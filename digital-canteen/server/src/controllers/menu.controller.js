import { pool } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function serializeCategory(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    sortOrder: row.sort_order,
    isActive: Boolean(row.is_active),
    itemCount: row.item_count !== undefined ? Number(row.item_count) : undefined,
  };
}

export function serializeMenuItem(row) {
  const stockQty = Number(row.stock_qty);
  const lowStockThreshold = Number(row.low_stock_threshold);
  const isAvailable = Boolean(row.is_available);

  return {
    id: row.id,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categorySlug: row.category_slug,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    stockQty,
    lowStockThreshold,
    isAvailable,
    isVeg: Boolean(row.is_veg),
    imageUrl: row.image_url,
    prepTimeMins: Number(row.prep_time_mins),
    isOutOfStock: stockQty <= 0,
    isLowStock: stockQty > 0 && stockQty <= lowStockThreshold,
    canOrder: isAvailable && stockQty > 0,
    updatedAt: row.updated_at,
  };
}

export const getPublicCategories = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT c.id, c.name, c.slug, c.sort_order, c.is_active,
            COUNT(m.id) AS item_count
     FROM categories c
     LEFT JOIN menu_items m ON m.category_id = c.id AND m.is_available = 1
     WHERE c.is_active = 1
     GROUP BY c.id
     ORDER BY c.sort_order ASC, c.name ASC`
  );

  res.json({
    success: true,
    categories: rows.map(serializeCategory),
  });
});

export const getPublicMenu = asyncHandler(async (req, res) => {
  const { category, search, vegOnly, inStockOnly } = req.query;

  const conditions = ['c.is_active = 1'];
  const params = [];

  if (category && category !== 'all') {
    if (/^\d+$/.test(String(category))) {
      conditions.push('m.category_id = ?');
      params.push(Number(category));
    } else {
      conditions.push('c.slug = ?');
      params.push(String(category));
    }
  }

  if (search && String(search).trim() !== '') {
    const likeTerm = `%${String(search).trim()}%`;
    conditions.push('(m.name LIKE ? OR m.description LIKE ? OR c.name LIKE ?)');
    params.push(likeTerm, likeTerm, likeTerm);
  }

  if (vegOnly === 'true' || vegOnly === '1') {
    conditions.push('m.is_veg = 1');
  }

  if (inStockOnly === 'true' || inStockOnly === '1') {
    conditions.push('m.is_available = 1 AND m.stock_qty > 0');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rows] = await pool.execute(
    `SELECT m.*, c.name AS category_name, c.slug AS category_slug
     FROM menu_items m
     INNER JOIN categories c ON c.id = m.category_id
     ${whereClause}
     ORDER BY c.sort_order ASC, m.is_available DESC, (m.stock_qty > 0) DESC, m.name ASC`,
    params
  );

  res.json({
    success: true,
    items: rows.map(serializeMenuItem),
    count: rows.length,
  });
});

export const getPublicMenuItemById = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApiError(400, 'Invalid menu item ID.');
  }

  const [rows] = await pool.execute(
    `SELECT m.*, c.name AS category_name, c.slug AS category_slug
     FROM menu_items m
     INNER JOIN categories c ON c.id = m.category_id
     WHERE m.id = ? AND c.is_active = 1
     LIMIT 1`,
    [id]
  );

  if (rows.length === 0) {
    throw new ApiError(404, 'Menu item not found.');
  }

  res.json({
    success: true,
    item: serializeMenuItem(rows[0]),
  });
});
