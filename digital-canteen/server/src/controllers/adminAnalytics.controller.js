import { pool } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { serializeMenuItem } from './menu.controller.js';

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const dateParam = req.query.date ? String(req.query.date) : getTodayDateString();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    throw new ApiError(400, 'Date must be formatted as YYYY-MM-DD.');
  }

  // Daily KPIs
  const [kpiRows] = await pool.execute(
    `SELECT
       COUNT(*) AS total_orders,
       COALESCE(SUM(total_amount), 0) AS total_revenue,
       COALESCE(AVG(total_amount), 0) AS avg_order_value,
       SUM(CASE WHEN status = 'PLACED' THEN 1 ELSE 0 END) AS placed_count,
       SUM(CASE WHEN status = 'PREPARING' THEN 1 ELSE 0 END) AS preparing_count,
       SUM(CASE WHEN status = 'READY' THEN 1 ELSE 0 END) AS ready_count,
       SUM(CASE WHEN status = 'COLLECTED' THEN 1 ELSE 0 END) AS collected_count
     FROM orders
     WHERE order_date = ?`,
    [dateParam]
  );

  // Payment method breakdown for the selected date
  const [paymentRows] = await pool.execute(
    `SELECT
       p.method,
       COUNT(*) AS count,
       COALESCE(SUM(p.amount), 0) AS amount,
       SUM(CASE WHEN p.status = 'PAID' THEN p.amount ELSE 0 END) AS paid_amount,
       SUM(CASE WHEN p.status = 'PENDING' THEN p.amount ELSE 0 END) AS pending_amount
     FROM payments p
     INNER JOIN orders o ON o.id = p.order_id
     WHERE o.order_date = ?
     GROUP BY p.method
     ORDER BY amount DESC`,
    [dateParam]
  );

  // 7-day sales trend ending on dateParam
  const [trendRows] = await pool.execute(
    `SELECT
       order_date AS date,
       COUNT(*) AS orders,
       COALESCE(SUM(total_amount), 0) AS revenue
     FROM orders
     WHERE order_date BETWEEN DATE_SUB(?, INTERVAL 6 DAY) AND ?
     GROUP BY order_date
     ORDER BY order_date ASC`,
    [dateParam, dateParam]
  );

  // Low-stock & out-of-stock counters
  const [stockCounts] = await pool.query(
    `SELECT
       SUM(CASE WHEN stock_qty <= 0 THEN 1 ELSE 0 END) AS out_of_stock_count,
       SUM(CASE WHEN stock_qty > 0 AND stock_qty <= low_stock_threshold THEN 1 ELSE 0 END) AS low_stock_count,
       COUNT(*) AS total_menu_items
     FROM menu_items`
  );

  // Total active students & staff
  const [userCounts] = await pool.query(
    `SELECT
       SUM(CASE WHEN role = 'STUDENT' AND is_active = 1 THEN 1 ELSE 0 END) AS students,
       SUM(CASE WHEN role = 'KITCHEN' AND is_active = 1 THEN 1 ELSE 0 END) AS kitchen_staff,
       SUM(CASE WHEN role = 'ADMIN' AND is_active = 1 THEN 1 ELSE 0 END) AS admins
     FROM users`
  );

  const kpi = kpiRows[0];
  res.json({
    success: true,
    date: dateParam,
    summary: {
      totalOrders: Number(kpi.total_orders),
      totalRevenue: Number(Number(kpi.total_revenue).toFixed(2)),
      avgOrderValue: Number(Number(kpi.avg_order_value).toFixed(2)),
      statusBreakdown: {
        PLACED: Number(kpi.placed_count || 0),
        PREPARING: Number(kpi.preparing_count || 0),
        READY: Number(kpi.ready_count || 0),
        COLLECTED: Number(kpi.collected_count || 0),
      },
    },
    paymentBreakdown: paymentRows.map((row) => ({
      method: row.method,
      count: Number(row.count),
      amount: Number(Number(row.amount).toFixed(2)),
      paidAmount: Number(Number(row.paid_amount).toFixed(2)),
      pendingAmount: Number(Number(row.pending_amount).toFixed(2)),
    })),
    salesTrend: trendRows.map((row) => ({
      date: row.date,
      orders: Number(row.orders),
      revenue: Number(Number(row.revenue).toFixed(2)),
    })),
    inventory: {
      totalItems: Number(stockCounts[0].total_menu_items || 0),
      lowStockCount: Number(stockCounts[0].low_stock_count || 0),
      outOfStockCount: Number(stockCounts[0].out_of_stock_count || 0),
    },
    users: {
      students: Number(userCounts[0].students || 0),
      kitchenStaff: Number(userCounts[0].kitchen_staff || 0),
      admins: Number(userCounts[0].admins || 0),
    },
  });
});

export const getTopItems = asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(Math.trunc(Number(req.query.days || 7)) || 7, 1), 90);
  const limit = Math.min(Math.max(Math.trunc(Number(req.query.limit || 8)) || 8, 1), 25);

  const [rows] = await pool.query(
    `SELECT
       oi.menu_item_id,
       oi.item_name_snapshot AS name,
       SUM(oi.quantity) AS units_sold,
       COALESCE(SUM(oi.line_total), 0) AS revenue,
       COUNT(DISTINCT oi.order_id) AS order_count
     FROM order_items oi
     INNER JOIN orders o ON o.id = oi.order_id
     WHERE o.order_date >= DATE_SUB(CURDATE(), INTERVAL ${days - 1} DAY)
     GROUP BY oi.menu_item_id, oi.item_name_snapshot
     ORDER BY units_sold DESC, revenue DESC
     LIMIT ${limit}`
  );

  res.json({
    success: true,
    days,
    items: rows.map((row) => ({
      menuItemId: row.menu_item_id,
      name: row.name,
      unitsSold: Number(row.units_sold),
      revenue: Number(Number(row.revenue).toFixed(2)),
      orderCount: Number(row.order_count),
    })),
  });
});

export const getLowStockAlerts = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT m.*, c.name AS category_name, c.slug AS category_slug
     FROM menu_items m
     INNER JOIN categories c ON c.id = m.category_id
     WHERE m.stock_qty <= m.low_stock_threshold
     ORDER BY m.stock_qty ASC, m.name ASC`
  );

  res.json({
    success: true,
    count: rows.length,
    items: rows.map(serializeMenuItem),
  });
});
