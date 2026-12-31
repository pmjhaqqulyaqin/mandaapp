import { Router } from 'express';
import { getMenusHandler, createMenuHandler, updateMenuHandler, deleteMenuHandler } from './controller';
import { requireStaff } from '../auth/middleware';
import { requireMenuPermission } from '../users/controller';

const router = Router();
const requireMenusMenu = [requireStaff, requireMenuPermission('menus')];

// Public - menus are needed for navigation
router.get('/', getMenusHandler);

// Protected (staff with "menus" menu access)
router.post('/', ...requireMenusMenu, createMenuHandler);
router.patch('/:id', ...requireMenusMenu, updateMenuHandler);
router.delete('/:id', ...requireMenusMenu, deleteMenuHandler);

export default router;
