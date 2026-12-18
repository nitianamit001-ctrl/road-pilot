import { Router } from 'express';
import {
  getDevices,
  getDeviceStatus,
  registerDevice,
  calibrateDevice,
  generateDeviceToken,
  revokeDeviceToken
} from '../controllers/devicesController.js';
import {
  authenticateUser,
  requireRole,
  enforceDemoViewerScope
} from '../middleware/auth.js';

export const devicesRouter = Router();

// Read-only device routes (OPERATOR, ADMIN, and DEMO_VIEWER with demo scope)
devicesRouter.get('/', authenticateUser, enforceDemoViewerScope, getDevices);
devicesRouter.get('/:id/status', authenticateUser, getDeviceStatus);

// Mutation endpoints (Strictly ADMIN only)
devicesRouter.post('/', authenticateUser, requireRole('ADMIN'), registerDevice);
devicesRouter.post(
  '/:id/calibrate',
  authenticateUser,
  requireRole('ADMIN'),
  calibrateDevice
);
devicesRouter.post(
  '/:id/token',
  authenticateUser,
  requireRole('ADMIN'),
  generateDeviceToken
);
devicesRouter.post(
  '/:id/revoke',
  authenticateUser,
  requireRole('ADMIN'),
  revokeDeviceToken
);

