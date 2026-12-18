import crypto from 'crypto';
import { MappedHazardModel, IMappedHazard } from '../models/mappedHazard.js';

export function calculateHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function isHeadingCompatible(heading1?: number | null, heading2?: number | null): boolean {
  if (heading1 == null || heading2 == null) return true; // Accept if either is unknown
  const diff = Math.abs(heading1 - heading2) % 360;
  const smallestAngle = diff > 180 ? 360 - diff : diff;
  return smallestAngle <= 90; // Prevents lane-crossing opposite direction mergers
}

export interface ClusterCandidate {
  organizationId: string;
  dataSource: 'LIVE' | 'DEMO' | 'REPLAY';
  anomalyClass: 'Pothole' | 'Speed Breaker' | 'Rough Road';
  lat: number;
  lng: number;
  impactIntensity: number;
  timestamp: Date;
  headingDeg?: number | null;
}

export async function clusterObservationToHazard(
  candidate: ClusterCandidate
): Promise<IMappedHazard> {
  const { organizationId, dataSource, anomalyClass, lat, lng, impactIntensity, timestamp, headingDeg } =
    candidate;

  // Search candidate hazards in vicinity (~0.0002 deg is approx 22 meters)
  const nearbyHazards = await MappedHazardModel.find({
    organizationId,
    dataSource,
    anomalyClass,
    centerLat: { $gte: lat - 0.0002, $lte: lat + 0.0002 },
    centerLng: { $gte: lng - 0.0002, $lte: lng + 0.0002 }
  }).exec();

  let matchedHazard: IMappedHazard | null = null;

  for (const hazard of nearbyHazards) {
    const dist = calculateHaversineDistanceMeters(lat, lng, hazard.centerLat, hazard.centerLng);
    if (dist <= 10.0 && isHeadingCompatible(headingDeg, hazard.travelHeadingDeg)) {
      matchedHazard = hazard;
      break;
    }
  }

  if (matchedHazard) {
    // Atomic update
    const newCount = matchedHazard.observationCount + 1;
    const newMean = Number(
      (
        (matchedHazard.meanImpactIntensity * matchedHazard.observationCount + impactIntensity) /
        newCount
      ).toFixed(2)
    );

    const updated = await MappedHazardModel.findOneAndUpdate(
      { hazardId: matchedHazard.hazardId, organizationId, dataSource },
      {
        $inc: { observationCount: 1 },
        $set: {
          lastObservedAt: timestamp,
          meanImpactIntensity: newMean
        }
      },
      { new: true }
    );

    return updated || matchedHazard;
  }

  // Create new hazard cluster
  const newHazardId = `haz-${crypto.randomUUID().slice(0, 8)}`;
  const created = await MappedHazardModel.create({
    hazardId: newHazardId,
    organizationId,
    dataSource,
    anomalyClass,
    centerLat: Number(lat.toFixed(6)),
    centerLng: Number(lng.toFixed(6)),
    observationCount: 1,
    firstDetectedAt: timestamp,
    lastObservedAt: timestamp,
    meanImpactIntensity: Number(impactIntensity.toFixed(2)),
    travelHeadingDeg: headingDeg != null ? Math.round(headingDeg) : null
  });

  return created;
}

