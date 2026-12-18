import { Router } from 'express';
import {
  getSettings,
  updateSettings,
  resetDemoState
} from '../controllers/settingsController.js';
import { authenticateUser, requireRole } from '../middleware/auth.js';

export const settingsRouter = Router();

settingsRouter.get('/', authenticateUser, getSettings);
settingsRouter.patch('/', authenticateUser, requireRole('ADMIN'), updateSettings);
settingsRouter.put('/', authenticateUser, requireRole('ADMIN'), updateSettings);
settingsRouter.post('/demo/reset', authenticateUser, requireRole('ADMIN'), resetDemoState);
settingsRouter.post('/demo-reset', authenticateUser, requireRole('ADMIN'), resetDemoState);

