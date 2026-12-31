import { Router } from 'express';
import { getPagesHandler, getPageBySlugHandler, createPageHandler, updatePageHandler, deletePageHandler } from './controller';
import { requireStaff } from '../auth/middleware';
import { requireMenuPermission } from '../users/controller';

const router = Router();
const requirePagesMenu = [requireStaff, requireMenuPermission('pages')];

// Public - pages are viewable by anyone
router.get('/', getPagesHandler);
router.get('/slug/:slug', getPageBySlugHandler);

// Protected (staff with "pages" menu access)
router.post('/', ...requirePagesMenu, createPageHandler);
router.patch('/:id', ...requirePagesMenu, updatePageHandler);
router.delete('/:id', ...requirePagesMenu, deletePageHandler);

export default router;
