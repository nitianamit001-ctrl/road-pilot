import { Router } from 'express';
import { getHazards, getHazardById } from '../controllers/hazardsController.js';
import { authenticateUser, enforceDemoViewerScope } from '../middleware/auth.js';

export const hazardsRouter = Router();

hazardsRouter.get('/', authenticateUser, enforceDemoViewerScope, getHazards);
hazardsRouter.get('/:id', authenticateUser, getHazardById);

