import { Router } from 'express';
import { requireApiKey } from '../../middlewares/apiKey';
import { requireStaff } from '../auth/middleware';
import { requireMenuPermission } from '../users/controller';
import * as Controller from './controller';

export const integrationsRoutes = Router();

// Public endpoints (secured by API Key)
integrationsRoutes.get('/v1/employees', requireApiKey, Controller.getEmployeesSync);
integrationsRoutes.get('/v1/classes-students', requireApiKey, Controller.getClassesStudentsSync);
integrationsRoutes.get('/v1/attendances', requireApiKey, Controller.getAttendancesSync);

// Admin / granted staff endpoints ("integrations" menu permission)
const requireIntegrationsMenu = [requireStaff, requireMenuPermission('integrations')];
integrationsRoutes.get('/admin/apps', ...requireIntegrationsMenu, Controller.getApps);
integrationsRoutes.post('/admin/apps', ...requireIntegrationsMenu, Controller.createApp);
integrationsRoutes.put('/admin/apps/:id', ...requireIntegrationsMenu, Controller.updateAppStatus);
integrationsRoutes.delete('/admin/apps/:id', ...requireIntegrationsMenu, Controller.deleteApp);
