import crypto from 'crypto';
import { pool, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ALLOWED_NEXT_STATUS, isValidTransition, ORDER_STATUS } from '../utils/orderStatus.js';

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generatePaymentRef(method) {
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `SIM-${method}-${suffix}`;
}

function parsePositiveId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApiError(400, 'Invalid order ID.');
  }
  return id;
}

async function hydrateOrders(connection, orderRows) {
  if (orderRows.length === 0) return [];
  const ids = orderRows.map((o) => o.id);
  const placeholders = ids.map(() => '?').join(', ');

  const [itemRows] = await connection.execute(
    `SELECT order_id, menu_item_id, item_name_snapshot, unit_price_snapshot, quantity, line_total
     FROM order_items
     WHERE order_id IN (${placeholders})
     ORDER BY id ASC`,
    ids
  );

  const [historyRows] = await connection.execute(
    `SELECT h.order_id, h.status, h.changed_at, u.name AS changed_by_name
     FROM order_status_history h
     INNER JOIN users u ON u.id = h.changed_by
     WHERE h.order_id IN (${placeholders})
     ORDER BY h.changed_at ASC, h.id ASC`,
    ids
  );

  const itemsByOrder = new Map();
  for (const item of itemRows) {
    if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
    itemsByOrder.get(item.order_id).push({
      menuItemId: item.menu_item_id,
      name: item.item_name_snapshot,
      unitPrice: Number(item.unit_price_snapshot),
      quantity: Number(item.quantity),
      lineTotal: Number(item.line_total),
    });
  }

  const historyByOrder = new Map();
  for (const h of historyRows) {
    if (!historyByOrder.has(h.order_id)) historyByOrder.set(h.order_id, []);
    historyByOrder.get(h.order_id).push({
      status: h.status,
      changedBy: h.changed_by_name,
      changedAt: h.changed_at,
    });
  }

  return orderRows.map((o) => ({
    id: o.id,
    tokenNumber: o.token_number,
    orderDate: o.order_date,
    status: o.status,
    nextStatus: ALLOWED_NEXT_STATUS[o.status] || null,
    subtotal: Number(o.subtotal),
    taxAmount: Number(o.tax_amount),
    totalAmount: Number(o.total_amount),
    notes: o.notes,
    student: {
      id: o.user_id,
      name: o.student_name,
      email: o.student_email,
      rollNo: o.student_roll_no,
    },
    payment: o.payment_method
      ? {
          method: o.payment_method,
          amount: Number(o.payment_amount),
          status: o.payment_status,
          referenceCode: o.payment_ref,
          payerHint: o.payment_hint,
          paidAt: o.payment_paid_at,
        }
      : null,
    items: itemsByOrder.get(o.id) || [],
    statusHistory: historyByOrder.get(o.id) || [],
    createdAt: o.created_at,
    updatedAt: o.updated_at,
  }));
}

// ============================================================================
// STUDENT: Place Order (Atomic Stock Decrement + Server Pricing + Sim Payment)
// ============================================================================

export const createOrder = asyncHandler(async (req, res) => {
  const { items, paymentMethod, paymentDetails = {}, notes } = req.body;

  // Validate simulated payment details cleanly (never stores raw card number/CVV)
  let payerHint = 'Pay at counter';
  if (paymentMethod === 'UPI') {
    const upiId = (paymentDetails.upiId || '').trim();
    if (!/^[a-zA-Z0-9._-]{2,50}@[a-zA-Z]{2,30}$/.test(upiId)) {
      throw new ApiError(400, 'Please enter a valid UPI ID (e.g., name@upi).');
    }
    payerHint = upiId;
  } else if (paymentMethod === 'CARD') {
    const last4 = (paymentDetails.cardLast4 || '').trim();
    if (!/^\d{4}$/.test(last4)) {
      throw new ApiError(400, 'Please provide valid simulated card details.');
    }
    payerHint = `****${last4}`;
  }

  // Merge duplicate menu item IDs and sort ascending to prevent lock deadlocks
  const mergedMap = new Map();
  for (const entry of items) {
    const current = mergedMap.get(entry.menuItemId) || 0;
    mergedMap.set(entry.menuItemId, current + entry.quantity);
  }
  const sortedIds = Array.from(mergedMap.keys()).sort((a, b) => a - b);

  const createdOrderId = await withTransaction(async (conn) => {
    const placeholders = sortedIds.map(() => '?').join(', ');

    // Row-level lock prevents race conditions on concurrent orders
    const [menuRows] = await conn.execute(
      `SELECT m.id, m.name, m.price, m.stock_qty, m.is_available, c.is_active AS category_active
       FROM menu_items m
       INNER JOIN categories c ON c.id = m.category_id
       WHERE m.id IN (${placeholders})
       FOR UPDATE`,
      sortedIds
    );

    const menuById = new Map(menuRows.map((row) => [row.id, row]));

    let subtotal = 0;
    const lineItems = [];

    for (const itemId of sortedIds) {
      const requestedQty = mergedMap.get(itemId);
      const item = menuById.get(itemId);

      if (!item || !item.category_active) {
        throw new ApiError(404, `Menu item #${itemId} is no longer available.`);
      }
      if (!item.is_available) {
        throw new ApiError(409, `"${item.name}" is currently unavailable.`);
      }
      if (Number(item.stock_qty) <= 0) {
        throw new ApiError(409, `"${item.name}" is out of stock.`);
      }
      if (Number(item.stock_qty) < requestedQty) {
        throw new ApiError(
          409,
          `Only ${item.stock_qty} unit(s) of "${item.name}" left in stock.`
        );
      }

      // Server-side price calculation ONLY
      const unitPrice = Number(item.price);
      const lineTotal = Number((unitPrice * requestedQty).toFixed(2));
      subtotal += lineTotal;

      lineItems.push({
        menuItemId: item.id,
        name: item.name,
        unitPrice,
        quantity: requestedQty,
        lineTotal,
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    const taxAmount = Number((subtotal * env.taxRate).toFixed(2));
    const totalAmount = Number((subtotal + taxAmount).toFixed(2));

    // Decrement stock atomically
    for (const line of lineItems) {
      const [updateResult] = await conn.execute(
        'UPDATE menu_items SET stock_qty = stock_qty - ? WHERE id = ? AND stock_qty >= ?',
        [line.quantity, line.menuItemId, line.quantity]
      );
      if (updateResult.affectedRows !== 1) {
        throw new ApiError(409, `"${line.name}" ran out of stock. Please refresh your cart.`);
      }
    }

    // Generate collision-free daily sequential token number (T-001, T-002...)
    const orderDate = getTodayDateString();
    await conn.execute(
      'INSERT IGNORE INTO daily_token_counters (token_date, last_seq) VALUES (?, 0)',
      [orderDate]
    );
    const [counterRows] = await conn.execute(
      'SELECT last_seq FROM daily_token_counters WHERE token_date = ? FOR UPDATE',
      [orderDate]
    );
    const nextSeq = Number(counterRows[0].last_seq) + 1;
    await conn.execute(
      'UPDATE daily_token_counters SET last_seq = ? WHERE token_date = ?',
      [nextSeq, orderDate]
    );
    const tokenNumber = `T-${String(nextSeq).padStart(3, '0')}`;

    // Insert order
    const [orderResult] = await conn.execute(
      `INSERT INTO orders
         (user_id, token_number, order_date, status, subtotal, tax_amount, total_amount, notes)
       VALUES (?, ?, ?, 'PLACED', ?, ?, ?, ?)`,
      [
        req.user.id,
        tokenNumber,
        orderDate,
        subtotal,
        taxAmount,
        totalAmount,
        notes ? notes.trim() : null,
      ]
    );
    const orderId = orderResult.insertId;

    // Insert order item snapshots
    for (const line of lineItems) {
      await conn.execute(
        `INSERT INTO order_items
           (order_id, menu_item_id, item_name_snapshot, unit_price_snapshot, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [orderId, line.menuItemId, line.name, line.unitPrice, line.quantity, line.lineTotal]
      );
    }

    // Insert simulated payment record
    const paymentStatus = paymentMethod === 'CASH' ? 'PENDING' : 'PAID';
    const paymentRef = generatePaymentRef(paymentMethod);
    await conn.execute(
      `INSERT INTO payments
         (order_id, method, amount, status, reference_code, payer_hint, paid_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        orderId,
        paymentMethod,
        totalAmount,
        paymentStatus,
        paymentRef,
        payerHint,
        paymentStatus === 'PAID' ? new Date() : null,
      ]
    );

    // Record initial status history
    await conn.execute(
      'INSERT INTO order_status_history (order_id, status, changed_by) VALUES (?, ?, ?)',
      [orderId, ORDER_STATUS.PLACED, req.user.id]
    );

    return orderId;
  });

  const [orderRows] = await pool.execute(
    `SELECT o.*,
            u.name AS student_name, u.email AS student_email, u.roll_no AS student_roll_no,
            p.method AS payment_method, p.amount AS payment_amount, p.status AS payment_status,
            p.reference_code AS payment_ref, p.payer_hint AS payment_hint, p.paid_at AS payment_paid_at
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     LEFT JOIN payments p ON p.order_id = o.id
     WHERE o.id = ?`,
    [createdOrderId]
  );

  const [order] = await hydrateOrders(pool, orderRows);

  res.status(201).json({
    success: true,
    message: `Order placed! Your token number is ${order.tokenNumber}.`,
    order,
  });
});

// ============================================================================
// STUDENT: View Own Order History
// ============================================================================

export const getMyOrders = asyncHandler(async (req, res) => {
  const [orderRows] = await pool.execute(
    `SELECT o.*,
            u.name AS student_name, u.email AS student_email, u.roll_no AS student_roll_no,
            p.method AS payment_method, p.amount AS payment_amount, p.status AS payment_status,
            p.reference_code AS payment_ref, p.payer_hint AS payment_hint, p.paid_at AS payment_paid_at
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     LEFT JOIN payments p ON p.order_id = o.id
     WHERE o.user_id = ?
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT 50`,
    [req.user.id]
  );

  const orders = await hydrateOrders(pool, orderRows);
  res.json({ success: true, orders });
});

// ============================================================================
// KITCHEN & ADMIN: Live Order Queue
// ============================================================================

export const getOrderQueue = asyncHandler(async (req, res) => {
  const { status, date } = req.query;
  const conditions = [];
  const params = [];

  if (status && status !== 'active' && status !== 'all') {
    if (!Object.values(ORDER_STATUS).includes(status)) {
      throw new ApiError(400, 'Invalid status filter.');
    }
    conditions.push('o.status = ?');
    params.push(status);
  } else if (status === 'active' || !status) {
    conditions.push("o.status IN ('PLACED', 'PREPARING', 'READY')");
  }

  if (date === 'today' || (status === 'COLLECTED' && !date)) {
    conditions.push('o.order_date = ?');
    params.push(getTodayDateString());
  } else if (date && /^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
    conditions.push('o.order_date = ?');
    params.push(String(date));
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy =
    status === 'COLLECTED'
      ? 'ORDER BY o.updated_at DESC'
      : 'ORDER BY FIELD(o.status, "READY", "PREPARING", "PLACED", "COLLECTED"), o.created_at ASC';

  const [orderRows] = await pool.execute(
    `SELECT o.*,
            u.name AS student_name, u.email AS student_email, u.roll_no AS student_roll_no,
            p.method AS payment_method, p.amount AS payment_amount, p.status AS payment_status,
            p.reference_code AS payment_ref, p.payer_hint AS payment_hint, p.paid_at AS payment_paid_at
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     LEFT JOIN payments p ON p.order_id = o.id
     ${whereClause}
     ${orderBy}
     LIMIT 100`,
    params
  );

  // Also return live tab counts for today
  const [countRows] = await pool.execute(
    `SELECT status, COUNT(*) AS cnt
     FROM orders
     WHERE status IN ('PLACED', 'PREPARING', 'READY') OR (status = 'COLLECTED' AND order_date = ?)
     GROUP BY status`,
    [getTodayDateString()]
  );

  const counts = { PLACED: 0, PREPARING: 0, READY: 0, COLLECTED: 0 };
  for (const row of countRows) {
    counts[row.status] = Number(row.cnt);
  }

  const orders = await hydrateOrders(pool, orderRows);
  res.json({ success: true, orders, counts });
});

// ============================================================================
// STUDENT (owner) / KITCHEN / ADMIN: Get Single Order Details
// ============================================================================

export const getOrderById = asyncHandler(async (req, res) => {
  const orderId = parsePositiveId(req.params.id);

  const [orderRows] = await pool.execute(
    `SELECT o.*,
            u.name AS student_name, u.email AS student_email, u.roll_no AS student_roll_no,
            p.method AS payment_method, p.amount AS payment_amount, p.status AS payment_status,
            p.reference_code AS payment_ref, p.payer_hint AS payment_hint, p.paid_at AS payment_paid_at
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     LEFT JOIN payments p ON p.order_id = o.id
     WHERE o.id = ?
     LIMIT 1`,
    [orderId]
  );

  if (orderRows.length === 0) {
    throw new ApiError(404, 'Order not found.');
  }

  const row = orderRows[0];
  if (req.user.role === 'STUDENT' && row.user_id !== req.user.id) {
    throw new ApiError(403, 'You do not have permission to view this order.');
  }

  const [order] = await hydrateOrders(pool, orderRows);
  res.json({ success: true, order });
});

// ============================================================================
// KITCHEN & ADMIN: Advance Order Status (Strict Forward-Only Transitions)
// ============================================================================

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const orderId = parsePositiveId(req.params.id);
  const { status: nextStatus } = req.body;

  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      'SELECT id, status, token_number FROM orders WHERE id = ? FOR UPDATE',
      [orderId]
    );
    if (rows.length === 0) {
      throw new ApiError(404, 'Order not found.');
    }

    const currentStatus = rows[0].status;
    if (!isValidTransition(currentStatus, nextStatus)) {
      const expected = ALLOWED_NEXT_STATUS[currentStatus];
      const msg = expected
        ? `Invalid transition from ${currentStatus} to ${nextStatus}. Next allowed status is ${expected}.`
        : `Order ${rows[0].token_number} has already been collected.`;
      throw new ApiError(400, msg);
    }

    await conn.execute('UPDATE orders SET status = ? WHERE id = ?', [nextStatus, orderId]);
    await conn.execute(
      'INSERT INTO order_status_history (order_id, status, changed_by) VALUES (?, ?, ?)',
      [orderId, nextStatus, req.user.id]
    );

    // Cash-on-pickup payments are settled when the order is marked Collected
    if (nextStatus === ORDER_STATUS.COLLECTED) {
      await conn.execute(
        `UPDATE payments
         SET status = 'PAID', paid_at = COALESCE(paid_at, NOW())
         WHERE order_id = ? AND method = 'CASH' AND status = 'PENDING'`,
        [orderId]
      );
    }
  });

  const [updatedRows] = await pool.execute(
    `SELECT o.*,
            u.name AS student_name, u.email AS student_email, u.roll_no AS student_roll_no,
            p.method AS payment_method, p.amount AS payment_amount, p.status AS payment_status,
            p.reference_code AS payment_ref, p.payer_hint AS payment_hint, p.paid_at AS payment_paid_at
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     LEFT JOIN payments p ON p.order_id = o.id
     WHERE o.id = ?`,
    [orderId]
  );

  const [order] = await hydrateOrders(pool, updatedRows);
  res.json({
    success: true,
    message: `Order ${order.tokenNumber} moved to ${order.status}.`,
    order,
  });
});
