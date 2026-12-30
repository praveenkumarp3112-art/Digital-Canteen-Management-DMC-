import { Router } from 'express';
import { z } from 'zod';
import {
  createCategory,
  createMenuItem,
  createStaffAccount,
  deleteMenuItem,
  getAllCategories,
  getAllMenuItems,
  getStaffAccounts,
  updateCategory,
  updateMenuItem,
  updateMenuStock,
  updateStaffAccount,
} from '../controllers/admin.controller.js';
import {
  getDashboardSummary,
  getLowStockAlerts,
  getTopItems,
} from '../controllers/adminAnalytics.controller.js';
import { requireRole, verifyToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

// Enforce authentication + ADMIN role on EVERY /api/admin route
router.use(verifyToken, requireRole('ADMIN'));

// Categories
const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters.').max(60),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

const updateCategorySchema = createCategorySchema.partial();

router.get('/categories', getAllCategories);
router.post('/categories', validate(createCategorySchema), createCategory);
router.patch('/categories/:id', validate(updateCategorySchema), updateCategory);

// Menu items
const createMenuItemSchema = z.object({
  categoryId: z.coerce.number().int().positive('Please select a category.'),
  name: z.string().trim().min(2, 'Item name must be at least 2 characters.').max(120),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  price: z.coerce
    .number({ invalid_type_error: 'Price must be a valid number.' })
    .positive('Price must be greater than ₹0.')
    .max(10000, 'Price cannot exceed ₹10,000.'),
  stockQty: z.coerce
    .number({ invalid_type_error: 'Stock must be a whole number.' })
    .int('Stock must be a whole number.')
    .min(0, 'Stock cannot be negative.')
    .max(10000),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000).optional(),
  isAvailable: z.boolean().optional(),
  isVeg: z.boolean().optional(),
  imageUrl: z
    .string()
    .trim()
    .url('Image URL must be a valid URL.')
    .max(500)
    .optional()
    .or(z.literal('')),
  prepTimeMins: z.coerce.number().int().min(1).max(120).optional(),
});

const updateMenuItemSchema = createMenuItemSchema.partial();

const updateStockSchema = z.object({
  stockQty: z.coerce
    .number({ invalid_type_error: 'Stock quantity must be a whole number.' })
    .int('Stock quantity must be a whole number.')
    .min(0, 'Stock quantity cannot be negative.')
    .max(10000),
  mode: z.enum(['set', 'add']).optional(),
});

router.get('/menu', getAllMenuItems);
router.post('/menu', validate(createMenuItemSchema), createMenuItem);
router.patch('/menu/:id', validate(updateMenuItemSchema), updateMenuItem);
router.patch('/menu/:id/stock', validate(updateStockSchema), updateMenuStock);
router.delete('/menu/:id', deleteMenuItem);

// Staff management
const createStaffSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
  email: z.string().trim().email('Enter a valid email address.').max(150),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(72)
    .regex(/[A-Za-z]/, 'Password must contain a letter.')
    .regex(/\d/, 'Password must contain a number.'),
  role: z.enum(['KITCHEN', 'ADMIN'], {
    errorMap: () => ({ message: 'Role must be KITCHEN or ADMIN.' }),
  }),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.')
    .optional()
    .or(z.literal('')),
});

const updateStaffSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.')
    .optional()
    .or(z.literal('')),
  role: z.enum(['KITCHEN', 'ADMIN']).optional(),
  isActive: z.boolean().optional(),
  password: z
    .string()
    .min(8, 'New password must be at least 8 characters.')
    .max(72)
    .regex(/[A-Za-z]/, 'Password must contain a letter.')
    .regex(/\d/, 'Password must contain a number.')
    .optional()
    .or(z.literal('')),
});

router.get('/staff', getStaffAccounts);
router.post('/staff', validate(createStaffSchema), createStaffAccount);
router.patch('/staff/:id', validate(updateStaffSchema), updateStaffAccount);

// Dashboard analytics
router.get('/dashboard/summary', getDashboardSummary);
router.get('/dashboard/top-items', getTopItems);
router.get('/dashboard/low-stock', getLowStockAlerts);

export default router;
