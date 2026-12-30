import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { serializeCategory, serializeMenuItem } from './menu.controller.js';

const SALT_ROUNDS = 10;

function toSlug(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function parsePositiveId(raw, label = 'ID') {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
  return id;
}

function serializeStaff(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    phone: row.phone,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ============================================================================
// Category Management
// ============================================================================

export const getAllCategories = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT c.id, c.name, c.slug, c.sort_order, c.is_active,
            COUNT(m.id) AS item_count
     FROM categories c
     LEFT JOIN menu_items m ON m.category_id = c.id
     GROUP BY c.id
     ORDER BY c.sort_order ASC, c.name ASC`
  );
  res.json({ success: true, categories: rows.map(serializeCategory) });
});

export const createCategory = asyncHandler(async (req, res) => {
  const { name, sortOrder = 0, isActive = true } = req.body;
  const slug = toSlug(name);
  if (!slug) {
    throw new ApiError(400, 'Category name must contain letters or numbers.');
  }

  const [result] = await pool.execute(
    'INSERT INTO categories (name, slug, sort_order, is_active) VALUES (?, ?, ?, ?)',
    [name.trim(), slug, sortOrder, isActive ? 1 : 0]
  );

  const [rows] = await pool.execute(
    'SELECT *, 0 AS item_count FROM categories WHERE id = ?',
    [result.insertId]
  );

  res.status(201).json({
    success: true,
    message: 'Category created.',
    category: serializeCategory(rows[0]),
  });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'category ID');
  const { name, sortOrder, isActive } = req.body;

  const [existing] = await pool.execute('SELECT * FROM categories WHERE id = ?', [id]);
  if (existing.length === 0) {
    throw new ApiError(404, 'Category not found.');
  }

  const updates = [];
  const params = [];

  if (name !== undefined) {
    const slug = toSlug(name);
    if (!slug) throw new ApiError(400, 'Category name must contain letters or numbers.');
    updates.push('name = ?', 'slug = ?');
    params.push(name.trim(), slug);
  }
  if (sortOrder !== undefined) {
    updates.push('sort_order = ?');
    params.push(sortOrder);
  }
  if (isActive !== undefined) {
    updates.push('is_active = ?');
    params.push(isActive ? 1 : 0);
  }

  if (updates.length === 0) {
    throw new ApiError(400, 'Provide at least one field to update.');
  }

  params.push(id);
  await pool.execute(`UPDATE categories SET ${updates.join(', ')} WHERE id = ?`, params);

  const [rows] = await pool.execute(
    `SELECT c.*, COUNT(m.id) AS item_count
     FROM categories c
     LEFT JOIN menu_items m ON m.category_id = c.id
     WHERE c.id = ?
     GROUP BY c.id`,
    [id]
  );

  res.json({
    success: true,
    message: 'Category updated.',
    category: serializeCategory(rows[0]),
  });
});

// ============================================================================
// Menu Item Management
// ============================================================================

export const getAllMenuItems = asyncHandler(async (req, res) => {
  const { category, search, stockStatus } = req.query;
  const conditions = [];
  const params = [];

  if (category && category !== 'all') {
    if (!/^\d+$/.test(String(category))) {
      throw new ApiError(400, 'Invalid category filter.');
    }
    conditions.push('m.category_id = ?');
    params.push(Number(category));
  }
  if (search && String(search).trim() !== '') {
    const like = `%${String(search).trim()}%`;
    conditions.push('(m.name LIKE ? OR m.description LIKE ?)');
    params.push(like, like);
  }
  if (stockStatus === 'out') {
    conditions.push('m.stock_qty <= 0');
  } else if (stockStatus === 'low') {
    conditions.push('m.stock_qty > 0 AND m.stock_qty <= m.low_stock_threshold');
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `SELECT m.*, c.name AS category_name, c.slug AS category_slug
     FROM menu_items m
     INNER JOIN categories c ON c.id = m.category_id
     ${where}
     ORDER BY c.sort_order ASC, m.name ASC`,
    params
  );

  res.json({
    success: true,
    items: rows.map(serializeMenuItem),
    count: rows.length,
  });
});

export const createMenuItem = asyncHandler(async (req, res) => {
  const {
    categoryId,
    name,
    description,
    price,
    stockQty,
    lowStockThreshold = 5,
    isAvailable = true,
    isVeg = true,
    imageUrl,
    prepTimeMins = 10,
  } = req.body;

  const [cat] = await pool.execute('SELECT id FROM categories WHERE id = ?', [categoryId]);
  if (cat.length === 0) {
    throw new ApiError(400, 'Selected category does not exist.');
  }

  const [result] = await pool.execute(
    `INSERT INTO menu_items
       (category_id, name, description, price, stock_qty, low_stock_threshold, is_available, is_veg, image_url, prep_time_mins)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      categoryId,
      name.trim(),
      description ? description.trim() : null,
      Number(price.toFixed(2)),
      stockQty,
      lowStockThreshold,
      isAvailable ? 1 : 0,
      isVeg ? 1 : 0,
      imageUrl ? imageUrl.trim() : null,
      prepTimeMins,
    ]
  );

  const [rows] = await pool.execute(
    `SELECT m.*, c.name AS category_name, c.slug AS category_slug
     FROM menu_items m
     INNER JOIN categories c ON c.id = m.category_id
     WHERE m.id = ?`,
    [result.insertId]
  );

  res.status(201).json({
    success: true,
    message: 'Menu item added.',
    item: serializeMenuItem(rows[0]),
  });
});

export const updateMenuItem = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'menu item ID');

  const [existing] = await pool.execute('SELECT id FROM menu_items WHERE id = ?', [id]);
  if (existing.length === 0) {
    throw new ApiError(404, 'Menu item not found.');
  }

  const fieldMap = {
    categoryId: 'category_id',
    name: 'name',
    description: 'description',
    price: 'price',
    stockQty: 'stock_qty',
    lowStockThreshold: 'low_stock_threshold',
    isAvailable: 'is_available',
    isVeg: 'is_veg',
    imageUrl: 'image_url',
    prepTimeMins: 'prep_time_mins',
  };

  const updates = [];
  const params = [];

  for (const [key, column] of Object.entries(fieldMap)) {
    if (req.body[key] === undefined) continue;
    let val = req.body[key];
    if (key === 'name') val = val.trim();
    if (key === 'description' || key === 'imageUrl') val = val ? val.trim() : null;
    if (key === 'price') val = Number(val.toFixed(2));
    if (key === 'isAvailable' || key === 'isVeg') val = val ? 1 : 0;
    updates.push(`${column} = ?`);
    params.push(val);
  }

  if (updates.length === 0) {
    throw new ApiError(400, 'Provide at least one field to update.');
  }

  params.push(id);
  await pool.execute(`UPDATE menu_items SET ${updates.join(', ')} WHERE id = ?`, params);

  const [rows] = await pool.execute(
    `SELECT m.*, c.name AS category_name, c.slug AS category_slug
     FROM menu_items m
     INNER JOIN categories c ON c.id = m.category_id
     WHERE m.id = ?`,
    [id]
  );

  res.json({
    success: true,
    message: 'Menu item updated.',
    item: serializeMenuItem(rows[0]),
  });
});

export const updateMenuStock = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'menu item ID');
  const { stockQty, mode = 'set' } = req.body;

  const [existing] = await pool.execute('SELECT stock_qty FROM menu_items WHERE id = ?', [id]);
  if (existing.length === 0) {
    throw new ApiError(404, 'Menu item not found.');
  }

  const currentQty = Number(existing[0].stock_qty);
  const nextQty = mode === 'add' ? currentQty + stockQty : stockQty;

  if (nextQty < 0) {
    throw new ApiError(400, 'Stock quantity cannot be negative.');
  }

  await pool.execute('UPDATE menu_items SET stock_qty = ? WHERE id = ?', [nextQty, id]);

  const [rows] = await pool.execute(
    `SELECT m.*, c.name AS category_name, c.slug AS category_slug
     FROM menu_items m
     INNER JOIN categories c ON c.id = m.category_id
     WHERE m.id = ?`,
    [id]
  );

  res.json({
    success: true,
    message: `Stock updated to ${nextQty}.`,
    item: serializeMenuItem(rows[0]),
  });
});

export const deleteMenuItem = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'menu item ID');

  const [result] = await pool.execute('DELETE FROM menu_items WHERE id = ?', [id]);
  if (result.affectedRows === 0) {
    throw new ApiError(404, 'Menu item not found.');
  }

  res.json({
    success: true,
    message: 'Menu item deleted.',
  });
});

// ============================================================================
// Staff Account Management (KITCHEN & ADMIN)
// ============================================================================

export const getStaffAccounts = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT id, name, email, role, phone, is_active, created_at, updated_at
     FROM users
     WHERE role IN ('KITCHEN', 'ADMIN')
     ORDER BY role ASC, name ASC`
  );

  res.json({
    success: true,
    staff: rows.map(serializeStaff),
  });
});

export const createStaffAccount = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const [existing] = await pool.execute('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
  if (existing.length > 0) {
    throw new ApiError(409, 'A user with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const [result] = await pool.execute(
    `INSERT INTO users (name, email, password_hash, role, phone, is_active)
     VALUES (?, ?, ?, ?, ?, 1)`,
    [name.trim(), normalizedEmail, passwordHash, role, phone ? phone.trim() : null]
  );

  const [rows] = await pool.execute(
    'SELECT id, name, email, role, phone, is_active, created_at, updated_at FROM users WHERE id = ?',
    [result.insertId]
  );

  res.status(201).json({
    success: true,
    message: `${role === 'ADMIN' ? 'Admin' : 'Kitchen staff'} account created.`,
    staffMember: serializeStaff(rows[0]),
  });
});

export const updateStaffAccount = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'staff ID');
  const { name, phone, role, isActive, password } = req.body;

  const [existing] = await pool.execute(
    "SELECT id, role, is_active FROM users WHERE id = ? AND role IN ('KITCHEN', 'ADMIN')",
    [id]
  );
  if (existing.length === 0) {
    throw new ApiError(404, 'Staff account not found.');
  }

  if (id === req.user.id) {
    if (isActive === false) {
      throw new ApiError(400, 'You cannot deactivate your own admin account.');
    }
    if (role && role !== 'ADMIN') {
      throw new ApiError(400, 'You cannot remove your own admin role.');
    }
  }

  const updates = [];
  const params = [];

  if (name !== undefined) {
    updates.push('name = ?');
    params.push(name.trim());
  }
  if (phone !== undefined) {
    updates.push('phone = ?');
    params.push(phone ? phone.trim() : null);
  }
  if (role !== undefined) {
    updates.push('role = ?');
    params.push(role);
  }
  if (isActive !== undefined) {
    updates.push('is_active = ?');
    params.push(isActive ? 1 : 0);
  }
  if (password) {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    updates.push('password_hash = ?');
    params.push(passwordHash);
  }

  if (updates.length === 0) {
    throw new ApiError(400, 'Provide at least one field to update.');
  }

  params.push(id);
  await pool.execute(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);

  const [rows] = await pool.execute(
    'SELECT id, name, email, role, phone, is_active, created_at, updated_at FROM users WHERE id = ?',
    [id]
  );

  res.json({
    success: true,
    message: 'Staff account updated.',
    staffMember: serializeStaff(rows[0]),
  });
});
