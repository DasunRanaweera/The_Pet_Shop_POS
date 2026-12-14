const mongoose = require('mongoose');

let memoryReplSet = null;

/**
 * Connect to MongoDB via Mongoose.
 * In non-production mode, if USE_IN_MEMORY_DB=true, starts an in-memory replica set
 * so Mongoose transactions work out-of-the-box without an external MongoDB server.
 */
async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = process.env.MONGODB_URI;

  if (
    process.env.NODE_ENV !== 'production' &&
    process.env.USE_IN_MEMORY_DB === 'true'
  ) {
    const { MongoMemoryReplSet } = require('mongodb-memory-server');
    memoryReplSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
    uri = memoryReplSet.getUri('pawstock');
    console.log('[DB] Started in-memory MongoDB replica set');
  }

  if (!uri) {
    throw new Error('MONGODB_URI environment variable is not defined');
  }

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(uri, {
    autoIndex: process.env.NODE_ENV !== 'production',
    serverSelectionTimeoutMS: 10000,
  });

  if (process.env.NODE_ENV !== 'test') {
    console.log(`[DB] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  }

  return conn.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryReplSet) {
    await memoryReplSet.stop();
    memoryReplSet = null;
  }
}

module.exports = { connectDB, disconnectDB };
