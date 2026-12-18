import { Router } from 'express';
import { getDashboardSummary } from '../controllers/dashboardController.js';
import { authenticateUser, enforceDemoViewerScope } from '../middleware/auth.js';

export const dashboardRouter = Router();

dashboardRouter.get('/summary', authenticateUser, enforceDemoViewerScope, getDashboardSummary);

