import { Router } from 'express';
import { exportTelemetryCsv } from '../controllers/exportController.js';
import { authenticateUser, requireRole } from '../middleware/auth.js';

export const exportRouter = Router();

// Export raw telemetry records as CSV (Stage 2 Table 3.1: OPERATOR, ADMIN. Returns 403 to DEMO_VIEWER)
exportRouter.post('/telemetry', authenticateUser, requireRole('OPERATOR', 'ADMIN'), exportTelemetryCsv);

