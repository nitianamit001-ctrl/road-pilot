import { Request, Response } from 'express';
import { DetectionObservationModel } from '../models/detectionObservation.js';
import {
  QueryObservationsDtoSchema,
  ReviewObservationDtoSchema
} from '../schemas/observation.js';

export async function getDetections(req: Request, res: Response): Promise<void> {
  const parseResult = QueryObservationsDtoSchema.safeParse(req.query);
  if (!parseResult.success) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid query parameters', details: parseResult.error.format() }
    });
    return;
  }

  const { page, limit, predictedClass, reviewStatus, deviceId, dataSource: queryDataSource } = parseResult.data;
  const organizationId = req.user?.organizationId || 'org_demo_01';

  const filter: Record<string, any> = { organizationId };
  if (queryDataSource && queryDataSource !== ('ALL' as any)) {
    filter.dataSource = queryDataSource;
  } else if (!queryDataSource && req.user?.role === 'DEMO_VIEWER') {
    filter.dataSource = 'DEMO';
  }

  if (predictedClass) filter.predictedClass = predictedClass;
  if (reviewStatus) filter.reviewStatus = reviewStatus;
  if (deviceId) filter.deviceId = deviceId;

  const skip = (page - 1) * limit;

  const [total, records] = await Promise.all([
    DetectionObservationModel.countDocuments(filter),
    DetectionObservationModel.find(filter)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
  ]);

  res.status(200).json({
    success: true,
    data: records,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1
    }
  });
}

export async function getDetectionById(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const organizationId = req.user?.organizationId || 'org_demo_01';

  const observation = await DetectionObservationModel.findOne({
    $or: [{ observationId: id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }],
    organizationId
  }).lean();

  if (!observation) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Observation ${id} not found` }
    });
    return;
  }

  res.status(200).json({ success: true, data: observation });
}

export async function reviewDetection(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const parseResult = ReviewObservationDtoSchema.safeParse(req.body);

  if (!parseResult.success) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid review payload', details: parseResult.error.format() }
    });
    return;
  }

  const { reviewStatus, reviewNotes } = parseResult.data;
  const organizationId = req.user?.organizationId || 'org_demo_01';
  const reviewer = req.user?.userId || 'Field Reviewer';

  const updated = await DetectionObservationModel.findOneAndUpdate(
    {
      $or: [{ observationId: id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }],
      organizationId
    },
    {
      $set: {
        reviewStatus,
        reviewNotes: reviewNotes || null,
        reviewedBy: reviewer,
        reviewedAt: new Date()
      }
    },
    { new: true }
  ).lean();

  if (!updated) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Observation ${id} not found` }
    });
    return;
  }

  res.status(200).json({
    success: true,
    data: updated
  });
}

