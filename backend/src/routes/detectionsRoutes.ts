import { Router } from 'express';
import {
  getDetections,
  getDetectionById,
  reviewDetection
} from '../controllers/detectionsController.js';
import {
  authenticateUser,
  requireRole,
  enforceDemoViewerScope
} from '../middleware/auth.js';

export const detectionsRouter = Router();

// Read observations list
detectionsRouter.get('/', authenticateUser, enforceDemoViewerScope, getDetections);

// Read single observation
detectionsRouter.get('/:id', authenticateUser, getDetectionById);

// Review status mutation: requires OPERATOR or ADMIN role
detectionsRouter.patch(
  '/:id/review',
  authenticateUser,
  requireRole('OPERATOR', 'ADMIN'),
  reviewDetection
);

