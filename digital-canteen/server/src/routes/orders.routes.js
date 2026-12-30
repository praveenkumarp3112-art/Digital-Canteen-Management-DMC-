import { Router } from 'express';
import { z } from 'zod';
import {
  createOrder,
  getMyOrders,
  getOrderById,
  getOrderQueue,
  updateOrderStatus,
} from '../controllers/orders.controller.js';
import { requireRole, verifyToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

// Every order endpoint requires authentication
router.use(verifyToken);

const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        menuItemId: z.coerce.number().int().positive('Invalid menu item ID.'),
        quantity: z.coerce
          .number()
          .int('Quantity must be a whole number.')
          .min(1, 'Quantity must be at least 1.')
          .max(25, 'Maximum 25 units per item per order.'),
      })
    )
    .min(1, 'Your cart is empty. Add at least one item.')
    .max(30, 'Maximum 30 different items per order.'),
  paymentMethod: z.enum(['UPI', 'CARD', 'CASH'], {
    errorMap: () => ({ message: 'Payment method must be UPI, CARD, or CASH.' }),
  }),
  paymentDetails: z
    .object({
      upiId: z.string().trim().max(80).optional(),
      cardLast4: z.string().trim().max(4).optional(),
    })
    .optional(),
  notes: z.string().trim().max(300, 'Notes cannot exceed 300 characters.').optional().or(z.literal('')),
});

const updateStatusSchema = z.object({
  status: z.enum(['PLACED', 'PREPARING', 'READY', 'COLLECTED'], {
    errorMap: () => ({ message: 'Invalid order status.' }),
  }),
});

// Student routes (declared BEFORE /:id so paths never collide)
router.post('/', requireRole('STUDENT'), validate(createOrderSchema), createOrder);
router.get('/my', requireRole('STUDENT'), getMyOrders);

// Kitchen & Admin queue route
router.get('/queue', requireRole('KITCHEN', 'ADMIN'), getOrderQueue);

// Single order view (STUDENT owns it, KITCHEN/ADMIN can inspect any)
router.get('/:id', requireRole('STUDENT', 'KITCHEN', 'ADMIN'), getOrderById);

// Status update (strict forward-only transition enforced in controller)
router.patch(
  '/:id/status',
  requireRole('KITCHEN', 'ADMIN'),
  validate(updateStatusSchema),
  updateOrderStatus
);

export default router;
