import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export async function demoLogin(req: Request, res: Response): Promise<void> {
  if (!env.EXHIBITION_MODE) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Demo authentication is disabled in this environment' }
    });
    return;
  }

  // Issue demo viewer token
  const token = jwt.sign(
    {
      userId: 'booth-demo-viewer',
      organizationId: 'org_demo_01',
      role: 'DEMO_VIEWER',
      dataSource: 'DEMO'
    },
    env.JWT_SECRET,
    { expiresIn: '24h' }
  );

  res.status(200).json({
    success: true,
    token,
    user: {
      userId: 'booth-demo-viewer',
      organizationId: 'org_demo_01',
      role: 'DEMO_VIEWER',
      name: 'Exhibition Booth Guest'
    }
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { username, password } = req.body;

  // Standard exhibition dev accounts
  if (username === 'admin' && password === 'RoadPilot2026!') {
    const token = jwt.sign(
      {
        userId: 'admin-01',
        organizationId: 'org_demo_01',
        role: 'ADMIN'
      },
      env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    res.status(200).json({
      success: true,
      token,
      user: { userId: 'admin-01', role: 'ADMIN', name: 'Lead System Administrator' }
    });
    return;
  }

  if (username === 'operator' && password === 'RoadPilot2026!') {
    const token = jwt.sign(
      {
        userId: 'operator-01',
        organizationId: 'org_demo_01',
        role: 'OPERATOR'
      },
      env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    res.status(200).json({
      success: true,
      token,
      user: { userId: 'operator-01', role: 'OPERATOR', name: 'Field Operator Davis' }
    });
    return;
  }

  res.status(401).json({
    success: false,
    error: { code: 'UNAUTHORIZED_CREDENTIALS', message: 'Invalid username or password' }
  });
}

