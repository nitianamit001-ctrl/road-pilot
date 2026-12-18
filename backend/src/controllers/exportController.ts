import { Request, Response } from 'express';
import { TelemetryBatchModel } from '../models/telemetryBatch.js';

export async function exportTelemetryCsv(req: Request, res: Response): Promise<void> {
  const organizationId = req.user?.organizationId || 'org_demo_01';
  const { sessionId, deviceId, limit = 50 } = req.body || {};

  const query: Record<string, any> = { organizationId };
  if (sessionId) query.sessionId = sessionId;
  if (deviceId) query.deviceId = deviceId;

  // Retrieve up to limit batches (each has 50 samples)
  const batches = await TelemetryBatchModel.find(query)
    .sort({ receivedAt: -1 })
    .limit(Math.min(limit, 200))
    .lean();

  const headers = [
    'timeMs',
    'sampleIndex',
    'ax',
    'ay',
    'az',
    'gx',
    'gy',
    'gz',
    'deviceId',
    'sessionId',
    'lat',
    'lng',
    'speedKmh'
  ];

  const csvRows: string[] = [headers.join(',')];

  for (const b of batches) {
    const lat = b.gpsFix?.lat ?? '';
    const lng = b.gpsFix?.lng ?? '';
    const speed = b.gpsFix?.speedKmh ?? '';

    for (const s of b.samples) {
      csvRows.push([
        s.timeMs,
        s.sampleIndex ?? 0,
        s.ax,
        s.ay,
        s.az,
        s.gx,
        s.gy,
        s.gz,
        b.deviceId,
        b.sessionId,
        lat,
        lng,
        speed
      ].join(','));
    }
  }

  const csvContent = csvRows.join('\n');
  const filename = `roadpilot_telemetry_export_${Date.now()}.csv`;

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csvContent);
}

