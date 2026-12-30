import bcrypt from 'bcryptjs';
import { pool, withTransaction } from '../config/db.js';

const SALT_ROUNDS = 10;

const DEMO_USERS = [
  {
    name: 'Campus Admin',
    email: 'admin@canteen.edu',
    password: 'Admin@123',
    role: 'ADMIN',
    phone: '9876543210',
    rollNo: null,
  },
  {
    name: 'Ravi Kitchen',
    email: 'kitchen@canteen.edu',
    password: 'Kitchen@123',
    role: 'KITCHEN',
    phone: '9876543211',
    rollNo: null,
  },
  {
    name: 'Priya Chef',
    email: 'priya.kitchen@canteen.edu',
    password: 'Kitchen@123',
    role: 'KITCHEN',
    phone: '9876543212',
    rollNo: null,
  },
  {
    name: 'Aarav Sharma',
    email: 'student@canteen.edu',
    password: 'Student@123',
    role: 'STUDENT',
    phone: '9876543220',
    rollNo: 'CS2024001',
  },
  {
    name: 'Ananya Verma',
    email: 'ananya@canteen.edu',
    password: 'Student@123',
    role: 'STUDENT',
    phone: '9876543221',
    rollNo: 'EC2024014',
  },
];

const CATEGORIES = [
  ['Breakfast & South Indian', 'breakfast-south-indian', 1],
  ['Snacks & Quick Bites', 'snacks-quick-bites', 2],
  ['Meals & Rice Bowls', 'meals-rice-bowls', 3],
  ['Sandwiches & Rolls', 'sandwiches-rolls', 4],
  ['Beverages', 'beverages', 5],
  ['Desserts', 'desserts', 6],
];

const MENU_ITEMS = [
  ['breakfast-south-indian', 'Masala Dosa', 'Crispy golden dosa stuffed with spiced potato bhaji, served with sambar and coconut chutney.', 55.0, 24, 6, 1, 1, 10],
  ['breakfast-south-indian', 'Idli Sambar (2 pcs)', 'Soft steamed rice cakes served hot with lentil sambar and fresh chutney.', 35.0, 30, 8, 1, 1, 5],
  ['breakfast-south-indian', 'Medu Vada (2 pcs)', 'Crunchy urad dal fritters paired with chutney and piping hot sambar.', 40.0, 4, 6, 1, 1, 6],
  ['breakfast-south-indian', 'Poha', 'Flattened rice tossed with mustard seeds, peanuts, curry leaves, and lemon.', 30.0, 18, 5, 1, 1, 5],
  ['snacks-quick-bites', 'Samosa (2 pcs)', 'Flaky pastry filled with spiced potatoes and green peas, served with tamarind chutney.', 25.0, 40, 10, 1, 1, 3],
  ['snacks-quick-bites', 'Veg Puff', 'Oven-baked puff pastry with savory mixed-vegetable masala filling.', 20.0, 3, 8, 1, 1, 2],
  ['snacks-quick-bites', 'Vada Pav', 'Mumbai-style spiced potato fritter inside a soft buttered pav with garlic chutney.', 22.0, 28, 8, 1, 1, 4],
  ['snacks-quick-bites', 'Masala Maggi', 'Classic campus favorite noodles cooked with veggies and aromatic spices.', 40.0, 22, 6, 1, 1, 8],
  ['meals-rice-bowls', 'Veg Thali', 'Dal tadka, seasonal sabzi, 3 chapatis, jeera rice, salad, and pickle.', 90.0, 16, 5, 1, 1, 12],
  ['meals-rice-bowls', 'Rajma Chawal Bowl', 'Comforting red kidney bean curry served over steamed basmati rice.', 70.0, 15, 5, 1, 1, 8],
  ['meals-rice-bowls', 'Chicken Biryani', 'Fragrant spiced basmati rice layered with marinated chicken and raita.', 120.0, 10, 4, 1, 0, 12],
  ['meals-rice-bowls', 'Paneer Fried Rice', 'Wok-tossed rice with golden paneer cubes, bell peppers, and soy sauce.', 85.0, 0, 5, 1, 1, 10],
  ['sandwiches-rolls', 'Veg Grilled Sandwich', 'Toasted bread loaded with cucumber, tomato, potato, mint chutney, and cheese.', 50.0, 14, 5, 1, 1, 8],
  ['sandwiches-rolls', 'Paneer Tikka Roll', 'Char-grilled spiced paneer wrapped in a flaky paratha with onion rings.', 75.0, 12, 4, 1, 1, 10],
  ['sandwiches-rolls', 'Egg Roll', 'Double-egg layered paratha roll with crunchy onions and tangy masala.', 60.0, 18, 5, 1, 0, 8],
  ['beverages', 'Cutting Chai', 'Hot spiced ginger-cardamom milk tea brewed fresh.', 15.0, 60, 15, 1, 1, 3],
  ['beverages', 'Cold Coffee', 'Chilled creamy espresso blend topped with cocoa dusting.', 45.0, 20, 6, 1, 1, 4],
  ['beverages', 'Fresh Lime Soda', 'Refreshing sweet-and-salt lime soda served ice cold.', 25.0, 25, 8, 1, 1, 3],
  ['desserts', 'Gulab Jamun (2 pcs)', 'Warm soft khoya dumplings soaked in rose-cardamom sugar syrup.', 35.0, 4, 6, 1, 1, 2],
  ['desserts', 'Chocolate Brownie', 'Fudgy dark chocolate square served slightly warm.', 50.0, 12, 4, 1, 1, 3],
];

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function seed() {
  console.log('[seed] Seeding Digital Canteen database...');

  await withTransaction(async (conn) => {
    // 1. Seed users with real bcrypt hashes
    const userIds = {};
    for (const u of DEMO_USERS) {
      const hash = await bcrypt.hash(u.password, SALT_ROUNDS);
      await conn.execute(
        `INSERT INTO users (name, email, password_hash, role, phone, roll_no, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           password_hash = VALUES(password_hash),
           role = VALUES(role),
           phone = VALUES(phone),
           is_active = 1`,
        [u.name, u.email, hash, u.role, u.phone, u.rollNo]
      );
      const [rows] = await conn.execute('SELECT id FROM users WHERE email = ?', [u.email]);
      userIds[u.email] = rows[0].id;
    }

    // 2. Seed categories
    const categoryIds = {};
    for (const [name, slug, sortOrder] of CATEGORIES) {
      await conn.execute(
        `INSERT INTO categories (name, slug, sort_order, is_active)
         VALUES (?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE name = VALUES(name), sort_order = VALUES(sort_order), is_active = 1`,
        [name, slug, sortOrder]
      );
      const [rows] = await conn.execute('SELECT id FROM categories WHERE slug = ?', [slug]);
      categoryIds[slug] = rows[0].id;
    }

    // 3. Seed menu items
    const itemMap = {};
    for (const [slug, name, description, price, stockQty, lowThreshold, isAvailable, isVeg, prepTime] of MENU_ITEMS) {
      const categoryId = categoryIds[slug];
      await conn.execute(
        `INSERT INTO menu_items
           (category_id, name, description, price, stock_qty, low_stock_threshold, is_available, is_veg, prep_time_mins)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           description = VALUES(description),
           price = VALUES(price),
           low_stock_threshold = VALUES(low_stock_threshold),
           is_veg = VALUES(is_veg),
           prep_time_mins = VALUES(prep_time_mins)`,
        [categoryId, name, description, price, stockQty, lowThreshold, isAvailable, isVeg, prepTime]
      );
      const [rows] = await conn.execute(
        'SELECT id, name, price FROM menu_items WHERE category_id = ? AND name = ?',
        [categoryId, name]
      );
      itemMap[name] = rows[0];
    }

    // 4. Seed sample orders only if orders table is empty (keeps script idempotent)
    const [existingOrders] = await conn.query('SELECT COUNT(*) AS count FROM orders');
    if (existingOrders[0].count === 0) {
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(today.getDate() - 1);

      const sampleOrders = [
        {
          userEmail: 'student@canteen.edu',
          date: formatDate(yesterday),
          token: 'T-001',
          status: 'COLLECTED',
          paymentMethod: 'UPI',
          paymentStatus: 'PAID',
          payerHint: 'aarav@upi',
          ref: 'SIM-SEED-1001',
          items: [
            ['Masala Dosa', 2],
            ['Cutting Chai', 2],
          ],
          notes: 'Less spicy chutney please.',
        },
        {
          userEmail: 'ananya@canteen.edu',
          date: formatDate(today),
          token: 'T-001',
          status: 'COLLECTED',
          paymentMethod: 'CARD',
          paymentStatus: 'PAID',
          payerHint: '****4242',
          ref: 'SIM-SEED-1002',
          items: [
            ['Chicken Biryani', 1],
            ['Fresh Lime Soda', 1],
          ],
          notes: null,
        },
        {
          userEmail: 'student@canteen.edu',
          date: formatDate(today),
          token: 'T-002',
          status: 'READY',
          paymentMethod: 'UPI',
          paymentStatus: 'PAID',
          payerHint: 'aarav@upi',
          ref: 'SIM-SEED-1003',
          items: [
            ['Samosa (2 pcs)', 2],
            ['Cold Coffee', 1],
          ],
          notes: null,
        },
        {
          userEmail: 'ananya@canteen.edu',
          date: formatDate(today),
          token: 'T-003',
          status: 'PREPARING',
          paymentMethod: 'CASH',
          paymentStatus: 'PENDING',
          payerHint: 'Pay at counter',
          ref: 'SIM-SEED-1004',
          items: [
            ['Veg Grilled Sandwich', 1],
            ['Masala Maggi', 1],
            ['Cutting Chai', 2],
          ],
          notes: 'Extra crispy sandwich.',
        },
        {
          userEmail: 'student@canteen.edu',
          date: formatDate(today),
          token: 'T-004',
          status: 'PLACED',
          paymentMethod: 'UPI',
          paymentStatus: 'PAID',
          payerHint: 'aarav@okaxis',
          ref: 'SIM-SEED-1005',
          items: [
            ['Veg Thali', 1],
            ['Gulab Jamun (2 pcs)', 1],
          ],
          notes: null,
        },
      ];

      const sequenceOrder = ['PLACED', 'PREPARING', 'READY', 'COLLECTED'];

      for (const ord of sampleOrders) {
        let subtotal = 0;
        const resolvedItems = ord.items.map(([itemName, qty]) => {
          const menuItem = itemMap[itemName];
          const lineTotal = Number((menuItem.price * qty).toFixed(2));
          subtotal += lineTotal;
          return { menuItem, qty, lineTotal };
        });
        subtotal = Number(subtotal.toFixed(2));

        const [orderResult] = await conn.execute(
          `INSERT INTO orders
             (user_id, token_number, order_date, status, subtotal, tax_amount, total_amount, notes)
           VALUES (?, ?, ?, ?, ?, 0.00, ?, ?)`,
          [userIds[ord.userEmail], ord.token, ord.date, ord.status, subtotal, subtotal, ord.notes]
        );
        const orderId = orderResult.insertId;

        for (const row of resolvedItems) {
          await conn.execute(
            `INSERT INTO order_items
               (order_id, menu_item_id, item_name_snapshot, unit_price_snapshot, quantity, line_total)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [orderId, row.menuItem.id, row.menuItem.name, row.menuItem.price, row.qty, row.lineTotal]
          );
        }

        await conn.execute(
          `INSERT INTO payments
             (order_id, method, amount, status, reference_code, payer_hint, paid_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            orderId,
            ord.paymentMethod,
            subtotal,
            ord.paymentStatus,
            ord.ref,
            ord.payerHint,
            ord.paymentStatus === 'PAID' ? new Date() : null,
          ]
        );

        const reachedIndex = sequenceOrder.indexOf(ord.status);
        for (let i = 0; i <= reachedIndex; i++) {
          const changedBy =
            i === 0 ? userIds[ord.userEmail] : userIds['kitchen@canteen.edu'];
          await conn.execute(
            `INSERT INTO order_status_history (order_id, status, changed_by)
             VALUES (?, ?, ?)`,
            [orderId, sequenceOrder[i], changedBy]
          );
        }
      }

      // Sync token counters so the next real order gets T-005 today
      await conn.execute(
        `INSERT INTO daily_token_counters (token_date, last_seq)
         VALUES (?, 1), (?, 4)
         ON DUPLICATE KEY UPDATE last_seq = GREATEST(last_seq, VALUES(last_seq))`,
        [formatDate(yesterday), formatDate(today)]
      );
      console.log(`[seed] Inserted ${sampleOrders.length} sample orders.`);
    } else {
      console.log('[seed] Orders already exist — skipping sample order creation.');
    }
  });

  console.log('[seed] Complete! Demo logins:');
  console.log('  Admin:   admin@canteen.edu   / Admin@123');
  console.log('  Kitchen: kitchen@canteen.edu / Kitchen@123');
  console.log('  Student: student@canteen.edu / Student@123');
  await pool.end();
}

seed().catch((err) => {
  console.error('[seed] Error:', err);
  process.exit(1);
});
