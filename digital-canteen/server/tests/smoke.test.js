/**
 * Automated API smoke & RBAC test script for Digital Canteen Management System.
 * Usage: Start the server against a seeded MySQL DB, then run:
 *   npm run test:api
 */

const BASE = process.env.API_URL || 'http://localhost:5000/api';

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`  PASS: ${msg}`);
}

async function req(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function main() {
  console.log(`Running smoke tests against ${BASE}\n`);

  // 1. Health check
  const health = await req('/health');
  assert(health.status === 200 && health.data.database === 'connected', 'Health check connected to MySQL');

  // 2. Demo logins
  const adminLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'admin@canteen.edu', password: 'Admin@123' },
  });
  assert(adminLogin.status === 200 && adminLogin.data.user.role === 'ADMIN', 'Admin login works');
  const adminToken = adminLogin.data.token;

  const kitchenLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'kitchen@canteen.edu', password: 'Kitchen@123' },
  });
  assert(kitchenLogin.status === 200 && kitchenLogin.data.user.role === 'KITCHEN', 'Kitchen login works');
  const kitchenToken = kitchenLogin.data.token;

  const studentLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'student@canteen.edu', password: 'Student@123' },
  });
  assert(studentLogin.status === 200 && studentLogin.data.user.role === 'STUDENT', 'Student login works');
  const studentToken = studentLogin.data.token;

  // 3. Invalid auth & RBAC checks
  const unauth = await req('/orders/my');
  assert(unauth.status === 401, 'Unauthenticated access to /orders/my returns 401');

  const studentOnAdmin = await req('/admin/dashboard/summary', { token: studentToken });
  assert(studentOnAdmin.status === 403, 'Student blocked from /admin/dashboard/summary (403)');

  const kitchenOnAdmin = await req('/admin/staff', { token: kitchenToken });
  assert(kitchenOnAdmin.status === 403, 'Kitchen blocked from /admin/staff (403)');

  const studentOnQueue = await req('/orders/queue', { token: studentToken });
  assert(studentOnQueue.status === 403, 'Student blocked from /orders/queue (403)');

  // 4. Menu & out-of-stock rejection
  const menu = await req('/menu');
  assert(menu.status === 200 && menu.data.items.length > 0, 'Public menu loads items');

  const outOfStock = menu.data.items.find((i) => i.isOutOfStock);
  if (outOfStock) {
    const oosRes = await req('/orders', {
      method: 'POST',
      token: studentToken,
      body: {
        items: [{ menuItemId: outOfStock.id, quantity: 1 }],
        paymentMethod: 'CASH',
      },
    });
    assert(oosRes.status === 409, `Out-of-stock item "${outOfStock.name}" rejected with 409`);
  }

  // 5. Server-side pricing & atomic stock decrement
  const inStock = menu.data.items.find((i) => i.canOrder && i.stockQty >= 2);
  assert(Boolean(inStock), 'Found available item for order test');
  const stockBefore = inStock.stockQty;

  const orderRes = await req('/orders', {
    method: 'POST',
    token: studentToken,
    body: {
      items: [{ menuItemId: inStock.id, quantity: 1, price: 0.01 }],
      paymentMethod: 'UPI',
      paymentDetails: { upiId: 'student@upi' },
      totalAmount: 0.01,
    },
  });
  assert(orderRes.status === 201, 'Student order created successfully');
  assert(orderRes.data.order.totalAmount >= inStock.price, 'Server ignored tampered client price');
  assert(orderRes.data.order.tokenNumber.startsWith('T-'), `Received token ${orderRes.data.order.tokenNumber}`);

  const afterMenu = await req(`/menu/${inStock.id}`);
  assert(afterMenu.data.item.stockQty === stockBefore - 1, 'Stock decremented atomically by 1');

  // 6. Restore stock so repeated runs keep data clean
  await req(`/admin/menu/${inStock.id}/stock`, {
    method: 'PATCH',
    token: adminToken,
    body: { stockQty: stockBefore, mode: 'set' },
  });

  // 7. Strict status transition check (PLACED -> READY skip must fail!)
  const newOrderId = orderRes.data.order.id;
  const badTransition = await req(`/orders/${newOrderId}/status`, {
    method: 'PATCH',
    token: kitchenToken,
    body: { status: 'READY' },
  });
  assert(badTransition.status === 400, 'Skipping PLACED -> READY is rejected (400)');

  for (const nextStatus of ['PREPARING', 'READY', 'COLLECTED']) {
    const tr = await req(`/orders/${newOrderId}/status`, {
      method: 'PATCH',
      token: kitchenToken,
      body: { status: nextStatus },
    });
    assert(tr.status === 200 && tr.data.order.status === nextStatus, `Order transitioned to ${nextStatus}`);
  }

  // 8. Admin analytics
  const summary = await req('/admin/dashboard/summary', { token: adminToken });
  assert(summary.status === 200 && summary.data.summary.totalOrders >= 1, 'Admin dashboard summary returns KPIs');

  const topItems = await req('/admin/dashboard/top-items?days=7', { token: adminToken });
  assert(topItems.status === 200 && Array.isArray(topItems.data.items), 'Top items endpoint works');

  const lowStock = await req('/admin/dashboard/low-stock', { token: adminToken });
  assert(lowStock.status === 200 && Array.isArray(lowStock.data.items), 'Low-stock endpoint works');

  console.log('\nAll API smoke tests passed!');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
