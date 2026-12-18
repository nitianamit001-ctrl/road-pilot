import { Request, Response } from 'express';
import { SettingsModel } from '../models/settings.js';
import { DetectionObservationModel } from '../models/detectionObservation.js';
import { MappedHazardModel } from '../models/mappedHazard.js';
import { TelemetryBatchModel } from '../models/telemetryBatch.js';
import { IngestionSequenceLedgerModel } from '../models/sequenceLedger.js';
import { UpdateSettingsDtoSchema } from '../schemas/settings.js';

export async function getSettings(req: Request, res: Response): Promise<void> {
  const organizationId = req.user?.organizationId || 'org_demo_01';
  const dataSource = req.user?.role === 'DEMO_VIEWER' ? 'DEMO' : (req.query.dataSource as string) || 'DEMO';

  let settings: any = await SettingsModel.findOne({ organizationId, dataSource }).lean();
  if (!settings) {
    settings = await SettingsModel.create({
      organizationId,
      dataSource: dataSource as any,
      generalPreferences: { theme: 'LIGHT', units: 'METRIC', coordinateFormat: 'DECIMAL' },
      alertThresholds: { moderateDisturbanceMs2: 4.0, highDisturbanceMs2: 8.0 }
    });
  }

  res.status(200).json({
    success: true,
    data: settings
  });
}

export async function updateSettings(req: Request, res: Response): Promise<void> {
  const parseResult = UpdateSettingsDtoSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid settings update payload', details: parseResult.error.format() }
    });
    return;
  }

  const organizationId = req.user?.organizationId || 'org_demo_01';
  const dataSource = (req.query.dataSource as string) || 'DEMO';

  const updateFields: Record<string, any> = { updatedAt: new Date() };
  if (parseResult.data.generalPreferences) {
    for (const [k, v] of Object.entries(parseResult.data.generalPreferences)) {
      updateFields[`generalPreferences.${k}`] = v;
    }
  }
  if (parseResult.data.alertThresholds) {
    for (const [k, v] of Object.entries(parseResult.data.alertThresholds)) {
      updateFields[`alertThresholds.${k}`] = v;
    }
  }

  const updated = await SettingsModel.findOneAndUpdate(
    { organizationId, dataSource },
    { $set: updateFields },
    { new: true, upsert: true }
  ).lean();

  res.status(200).json({
    success: true,
    data: updated
  });
}

export async function resetDemoState(req: Request, res: Response): Promise<void> {
  const organizationId = req.user?.organizationId || 'org_demo_01';

  await Promise.all([
    DetectionObservationModel.deleteMany({ organizationId, dataSource: 'DEMO' }),
    MappedHazardModel.deleteMany({ organizationId, dataSource: 'DEMO' }),
    TelemetryBatchModel.deleteMany({ organizationId, dataSource: 'DEMO' }),
    IngestionSequenceLedgerModel.deleteMany({ organizationId })
  ]);

  res.status(200).json({
    success: true,
    status: 'DEMO_STATE_RESET',
    message: 'All synthetic demo observations, hazards, and sequence ledgers cleared'
  });
}
