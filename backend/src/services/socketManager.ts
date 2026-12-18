import { Server as SocketIOServer } from 'socket.io';

let ioInstance: SocketIOServer | null = null;

export function setIoInstance(io: SocketIOServer): void {
  ioInstance = io;
}

export function getIoInstance(): SocketIOServer | null {
  return ioInstance;
}

export function emitToRoom(room: string, event: string, data: any): void {
  if (ioInstance) {
    ioInstance.to(room).emit(event, data);
  }
}

export function broadcastTelemetryStream(room: string, samples: any[], gpsFix?: any): void {
  const payload = {
    timestamp: new Date().toISOString(),
    room,
    dataSource: room === 'stream:live' ? 'LIVE' : 'DEMO',
    samples,
    gpsFix
  };
  emitToRoom(room, 'telemetry:stream', payload);
  if (ioInstance) {
    ioInstance.emit('telemetry:stream', payload);
  }
}

export function broadcastProvisionalDetection(room: string, observation: any): void {
  const payload = {
    observationId: observation.observationId,
    predictedClass: observation.predictedClass,
    modelConfidence: observation.modelConfidence,
    measuredImpactIntensity: observation.measuredImpactIntensity,
    inferenceLatencyMs: observation.inferenceLatencyMs,
    location: observation.location,
    timestamp: observation.timestamp,
    dataSource: observation.dataSource || (room === 'stream:live' ? 'LIVE' : 'DEMO'),
    room
  };
  emitToRoom(room, 'detection:provisional', payload);
  if (ioInstance) {
    ioInstance.emit('detection:provisional', payload);
  }
}

export function broadcastFinalizedDetection(room: string, observation: any): void {
  const payload = {
    ...(observation.toObject ? observation.toObject() : observation),
    dataSource: observation.dataSource || (room === 'stream:live' ? 'LIVE' : 'DEMO'),
    room
  };
  emitToRoom(room, 'detection:finalized', payload);
}

export function broadcastHazardUpdated(hazard: any): void {
  const targetRoom = hazard.dataSource === 'LIVE' ? 'stream:live' : 'stream:demo';
  emitToRoom(targetRoom, 'hazard:updated', hazard);
}

