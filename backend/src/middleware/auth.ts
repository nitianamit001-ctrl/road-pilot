import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { DeviceModel } from '../models/device.js';

export interface AuthenticatedUser {
  userId: string;
  organizationId: string;
  role: 'DEMO_VIEWER' | 'OPERATOR' | 'ADMIN';
  dataSource?: 'LIVE' | 'DEMO';
}

export interface AuthenticatedDevice {
  deviceId: string;
  organizationId: string;
  dataSource: 'LIVE' | 'DEMO';
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      device?: AuthenticatedDevice;
    }
  }
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function timingSafeCompare(provided: string, expected: string): boolean {
  const hashA = crypto.createHash('sha256').update(provided).digest();
  const hashB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// Device Ingestion Authentication
export async function authenticateDeviceToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = req.header('X-Device-Token');
  if (!token) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED_DEVICE_TOKEN_MISSING', message: 'X-Device-Token header required' }
    });
    return;
  }

  const tokenHash = hashToken(token);
  const device = await DeviceModel.findOne({ tokenHash });

  if (!device) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED_INVALID_DEVICE_TOKEN', message: 'Invalid device credentials' }
    });
    return;
  }

  // Bind server-derived identity
  req.device = {
    deviceId: device.deviceId,
    organizationId: device.organizationId,
    dataSource: device.dataSource,
    name: device.name
  };

  next();
}

// User JWT Authentication
export function authenticateUser(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED_TOKEN_MISSING', message: 'Bearer authorization token required' }
    });
    return;
  }

  const token = authHeader.substring(7);
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthenticatedUser;
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED_INVALID_TOKEN', message: 'Token expired or invalid' }
    });
  }
}

// Role-Based Access Control Guard
export function requireRole(...roles: Array<'DEMO_VIEWER' | 'OPERATOR' | 'ADMIN'>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' }
      });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN_INSUFFICIENT_ROLE',
          message: `Action requires one of: [${roles.join(', ')}]`
        }
      });
      return;
    }

    next();
  };
}

// Force DEMO datasource for DEMO_VIEWER unless caller explicitly requested LIVE or DEMO
export function enforceDemoViewerScope(req: Request, _res: Response, next: NextFunction): void {
  // If caller specifically requested LIVE or DEMO dataSource, honor it
  if (req.query.dataSource === 'LIVE' || req.query.dataSource === 'DEMO') {
    return next();
  }
  // Otherwise default demo viewer to DEMO
  if (req.user?.role === 'DEMO_VIEWER' && !req.query.dataSource) {
    req.query.dataSource = 'DEMO';
  }
  next();
}

