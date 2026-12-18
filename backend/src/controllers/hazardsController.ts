import { Request, Response } from 'express';
import { MappedHazardModel } from '../models/mappedHazard.js';
import { DetectionObservationModel } from '../models/detectionObservation.js';

export async function getHazards(req: Request, res: Response): Promise<void> {
  const organizationId = req.user?.organizationId || 'org_demo_01';
  const queryDataSource = req.query.dataSource as string | undefined;
  const anomalyClass = req.query.anomalyClass as string;

  const filter: Record<string, any> = { organizationId };
  if (queryDataSource && queryDataSource !== 'ALL') {
    filter.dataSource = queryDataSource;
  } else if (!queryDataSource && req.user?.role === 'DEMO_VIEWER') {
    filter.dataSource = 'DEMO';
  }

  if (anomalyClass && anomalyClass !== 'ALL') {
    filter.anomalyClass = anomalyClass;
  }

  const hazards = await MappedHazardModel.find(filter).sort({ lastObservedAt: -1 }).lean();

  res.status(200).json({
    success: true,
    data: hazards,
    count: hazards.length
  });
}

export async function getHazardById(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const organizationId = req.user?.organizationId || 'org_demo_01';

  const hazard = await MappedHazardModel.findOne({ hazardId: id, organizationId }).lean();
  if (!hazard) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Hazard ${id} not found` }
    });
    return;
  }

  const observations = await DetectionObservationModel.find({ hazardId: id })
    .sort({ timestamp: -1 })
    .limit(50)
    .lean();

  res.status(200).json({
    success: true,
    data: {
      hazard,
      observations
    }
  });
}

