import { Router } from 'express';
import { demoLogin, login } from '../controllers/authController.js';

export const authRouter = Router();

authRouter.post('/demo-login', demoLogin);
authRouter.post('/login', login);

