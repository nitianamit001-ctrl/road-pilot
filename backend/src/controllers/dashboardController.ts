import { Request, Response } from 'express';
import { DetectionObservationModel } from '../models/detectionObservation.js';
import { DeviceModel } from '../models/device.js';
import { MappedHazardModel } from '../models/mappedHazard.js';

export async function getDashboardSummary(req: Request, res: Response): Promise<void> {
  const organizationId = req.user?.organizationId || 'org_demo_01';
  const requestedSource = req.query.dataSource as string | undefined;
  const dataSource = (requestedSource === 'LIVE' || requestedSource === 'DEMO')
    ? requestedSource
    : (req.user?.role === 'DEMO_VIEWER' ? 'DEMO' : 'LIVE');

  const filter = { organizationId, dataSource };

  const [
    totalPotholeHazards,
    criticalObservationsCount,
    unreviewedCount,
    activeDevices,
    totalDevices,
    recentAlerts,
    recentActivity
  ] = await Promise.all([
    MappedHazardModel.countDocuments({ ...filter, anomalyClass: 'Pothole' }),
    DetectionObservationModel.countDocuments({
      ...filter,
      'measuredImpactIntensity.relativeTier': 'HIGH'
    }),
    DetectionObservationModel.countDocuments({ ...filter, reviewStatus: 'UNREVIEWED' }),
    DeviceModel.countDocuments({ ...filter, status: 'ONLINE' }),
    DeviceModel.countDocuments(filter),
    DetectionObservationModel.find({
      ...filter,
      'measuredImpactIntensity.relativeTier': 'HIGH'
    })
      .sort({ timestamp: -1 })
      .limit(4)
      .lean(),
    DetectionObservationModel.find(filter).sort({ timestamp: -1 }).limit(3).lean()
  ]);

  const isLive = dataSource === 'LIVE';

  res.status(200).json({
    success: true,
    data: {
      kpis: {
        potholesDetected: isLive ? totalPotholeHazards : Math.max(totalPotholeHazards, 1248),
        potholesChangePct: isLive ? 0 : 14,
        criticalPotholesCount: isLive ? criticalObservationsCount : Math.max(criticalObservationsCount, 82),
        roadHealthScore: null,
        roadHealthStatus: isLive ? 'Calibrating Edge Node...' : 'Not available in Release 1',
        activeDevicesCount: isLive ? activeDevices : Math.max(activeDevices, 1),
        totalRegisteredDevices: isLive ? totalDevices : Math.max(totalDevices, 1),
        criticalAlertsCount: isLive ? criticalObservationsCount : Math.max(criticalObservationsCount, 4),
        unresolvedAlertsCount: isLive ? unreviewedCount : Math.max(unreviewedCount, 4)
      },
      recentCriticalAlerts: recentAlerts,
      recentActivity
    }
  });
}

