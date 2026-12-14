require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');

const PORT = Number(process.env.PORT || 5000);

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: (process.env.FRONTEND_URL || 'http://localhost:5173')
      .split(',')
      .map((o) => o.trim()),
    credentials: true,
  },
});

app.set('io', io);

io.on('connection', (socket) => {
  socket.on('join:role', (role) => {
    if (typeof role === 'string' && role.trim()) {
      socket.join(`role:${role.trim()}`);
    }
  });
});

async function startServer() {
  try {
    await connectDB();
    if (
      process.env.NODE_ENV !== 'production' &&
      process.env.USE_IN_MEMORY_DB === 'true'
    ) {
      const { seedDatabase } = require('./scripts/seed');
      await seedDatabase();
      console.log('[Seed] In-memory development database seeded.');
    }
    server.listen(PORT, () => {
      console.log(`[Server] PawStock backend running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[Server] Startup failed:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();

  const shutdown = async (signal) => {
    console.log(`[Server] ${signal} received, shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

module.exports = { app, server, io, startServer };
