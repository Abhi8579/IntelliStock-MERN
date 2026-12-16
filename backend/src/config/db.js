import mongoose from 'mongoose';
import { env } from './env.js';

let replSetInstance = null;

export const connectDB = async () => {
  mongoose.set('strictQuery', true);

  let uri = env.mongodbUri;
  let usingMemory = false;

  if (env.useInMemoryDb || env.nodeEnv === 'test') {
    const { MongoMemoryReplSet } = await import('mongodb-memory-server');
    replSetInstance = await MongoMemoryReplSet.create({
      binary: {
        version: '7.0.14',
        downloadDir: process.env.MONGOMS_DOWNLOAD_DIR || 'C:/Users/91962/.cache/mongodb-binaries',
      },
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
    uri = replSetInstance.getUri('intellistock');
    usingMemory = true;
  }

  await mongoose.connect(uri, {
    autoIndex: true,
  });

  if (env.nodeEnv !== 'test') {
    console.log(
      `[DB] Connected to MongoDB (${usingMemory ? 'In-Memory ReplicaSet' : 'External Cluster'})`
    );
  }

  return { uri, usingMemory };
};

export const disconnectDB = async () => {
  await mongoose.disconnect();
  if (replSetInstance) {
    await replSetInstance.stop();
    replSetInstance = null;
  }
};

export const runInTransaction = async (fn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};
