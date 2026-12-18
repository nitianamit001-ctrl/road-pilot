import crypto from 'crypto';
import { Request, Response } from 'express';
import { DeviceModel } from '../models/device.js';
import {
  RegisterDeviceDtoSchema,
  CalibrateDeviceCommandDtoSchema
} from '../schemas/device.js';
import { hashToken } from '../middleware/auth.js';

export async function getDevices(req: Request, res: Response): Promise<void> {
  const organizationId = req.user?.organizationId || 'org_demo_01';
  const requestedSource = req.query.dataSource as string | undefined;
  const dataSource = (requestedSource === 'LIVE' || requestedSource === 'DEMO')
    ? requestedSource
    : (req.user?.role === 'DEMO_VIEWER' ? 'DEMO' : 'LIVE');

  const devices = await DeviceModel.find({ organizationId, dataSource })
    .select('-tokenHash')
    .sort({ lastSeenAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    data: devices,
    count: devices.length
  });
}

export async function getDeviceStatus(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const organizationId = req.user?.organizationId || 'org_demo_01';

  const device = await DeviceModel.findOne({ deviceId: id, organizationId })
    .select('-tokenHash')
    .lean();

  if (!device) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Device ${id} not found` }
    });
    return;
  }

  res.status(200).json({
    success: true,
    data: device
  });
}

export async function registerDevice(req: Request, res: Response): Promise<void> {
  const parseResult = RegisterDeviceDtoSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid device registration data', details: parseResult.error.format() }
    });
    return;
  }

  const { deviceId, name, dataSource } = parseResult.data;
  const organizationId = req.user?.organizationId || 'org_demo_01';

  // Generate a secret device token: rpd_live_<64_char_hex>
  const rawToken = `rpd_${dataSource.toLowerCase()}_${crypto.randomBytes(32).toString('hex')}`;
  const tokenHash = hashToken(rawToken);

  const device = await DeviceModel.create({
    deviceId,
    organizationId,
    name,
    dataSource,
    tokenHash,
    status: 'ONLINE',
    lastSeenAt: new Date(),
    calibrationOffsets: {
      delta_ax: 0,
      delta_ay: 0,
      delta_az: 0,
      delta_gx: 0,
      delta_gy: 0,
      delta_gz: 0,
      calibratedAt: new Date()
    },
    gpsStatus: 'NO_FIX'
  });

  res.status(201).json({
    success: true,
    data: {
      deviceId: device.deviceId,
      name: device.name,
      dataSource: device.dataSource,
      token: rawToken // One-time reveal
    }
  });
}

export async function calibrateDevice(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const parseResult = CalibrateDeviceCommandDtoSchema.safeParse(req.body);

  if (!parseResult.success) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid calibration command', details: parseResult.error.format() }
    });
    return;
  }

  const organizationId = req.user?.organizationId || 'org_demo_01';

  const newOffsets = {
    delta_ax: Number(((Math.random() - 0.5) * 0.08).toFixed(3)),
    delta_ay: Number(((Math.random() - 0.5) * 0.08).toFixed(3)),
    delta_az: Number(((Math.random() - 0.5) * 0.15).toFixed(3)),
    delta_gx: Number(((Math.random() - 0.5) * 0.01).toFixed(3)),
    delta_gy: Number(((Math.random() - 0.5) * 0.01).toFixed(3)),
    delta_gz: Number(((Math.random() - 0.5) * 0.01).toFixed(3)),
    calibratedAt: new Date()
  };

  const updated = await DeviceModel.findOneAndUpdate(
    { deviceId: id, organizationId },
    { $set: { calibrationOffsets: newOffsets, lastSeenAt: new Date() } },
    { new: true }
  )
    .select('-tokenHash')
    .lean();

  if (!updated) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Device ${id} not found` }
    });
    return;
  }

  res.status(200).json({
    success: true,
    status: 'CALIBRATION_SUCCESS',
    data: updated
  });
}

export async function generateDeviceToken(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const organizationId = req.user?.organizationId || 'org_demo_01';

  const device = await DeviceModel.findOne({ deviceId: id, organizationId });
  if (!device) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Device ${id} not found` }
    });
    return;
  }

  const rawToken = `rpd_${device.dataSource.toLowerCase()}_${crypto.randomBytes(32).toString('hex')}`;
  device.tokenHash = hashToken(rawToken);
  await device.save();

  res.status(200).json({
    success: true,
    data: {
      deviceId: device.deviceId,
      token: rawToken
    }
  });
}

export async function revokeDeviceToken(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const organizationId = req.user?.organizationId || 'org_demo_01';

  const device = await DeviceModel.findOne({ deviceId: id, organizationId });
  if (!device) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Device ${id} not found` }
    });
    return;
  }

  device.tokenHash = 'revoked_' + crypto.randomBytes(16).toString('hex');
  device.status = 'OFFLINE';
  await device.save();

  res.status(200).json({
    success: true,
    status: 'TOKEN_REVOKED',
    message: `Device token for ${id} has been revoked`
  });
}

