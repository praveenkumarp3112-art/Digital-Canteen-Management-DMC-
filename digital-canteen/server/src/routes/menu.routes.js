import { Router } from 'express';
import {
  getPublicCategories,
  getPublicMenu,
  getPublicMenuItemById,
} from '../controllers/menu.controller.js';

const router = Router();

router.get('/categories', getPublicCategories);
router.get('/menu', getPublicMenu);
router.get('/menu/:id', getPublicMenuItemById);

export default router;
