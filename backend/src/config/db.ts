import path from 'path';
import fs from 'fs';
import net from 'net';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.js';

let embeddedServer: MongoMemoryServer | null = null;

export interface DbConnectionResult {
  uri: string;
  isEmbedded: boolean;
  storageEngine?: string;
  dbPath?: string;
}

async function isNativeMongoAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port: 27017 });
    socket.setTimeout(400);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      resolve(false);
    });
  });
}

export async function connectDatabase(): Promise<DbConnectionResult> {
  let connectionUri = env.MONGODB_URI;
  let isEmbedded = false;
  let dbPath: string | undefined;

  if (!connectionUri || connectionUri === 'embedded') {
    const nativeAvailable = await isNativeMongoAvailable();
    if (nativeAvailable) {
      connectionUri = 'mongodb://127.0.0.1:27017/roadpilot';
    } else {
      isEmbedded = true;
      dbPath = path.resolve(process.cwd(), '.mongo-data');

      if (!fs.existsSync(dbPath)) {
        fs.mkdirSync(dbPath, { recursive: true });
      }

      const downloadDir = path.resolve(process.cwd(), '../mongodb-binaries');

      embeddedServer = await MongoMemoryServer.create({
        binary: {
          downloadDir
        },
        instance: {
          dbPath,
          storageEngine: 'wiredTiger'
        }
      });

      connectionUri = embeddedServer.getUri();
    }
  }

  await mongoose.connect(connectionUri, {
    writeConcern: {
      w: 1,
      j: true
    }
  });

  return {
    uri: connectionUri,
    isEmbedded,
    storageEngine: isEmbedded ? 'wiredTiger' : 'external',
    dbPath
  };
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (embeddedServer) {
    await embeddedServer.stop({ doCleanup: false });
    embeddedServer = null;
  }
}

export function isDbConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

