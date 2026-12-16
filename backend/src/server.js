import http from 'http';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { initSocketServer } from './sockets/socketHandler.js';
import { startScheduledJobs } from './jobs/scheduledJobs.js';
import { User } from './models/index.js';
import { runSeed } from './seeders/seedData.js';

const startServer = async () => {
  const { usingMemory } = await connectDB();

  if (usingMemory && env.autoSeedOnMemory) {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      console.log('[Seed] Initializing in-memory database with IntelliStock demo dataset...');
      await runSeed({ silent: false });
    }
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);
  startScheduledJobs();

  httpServer.listen(env.port, () => {
    console.log(`[Server] IntelliStock API + Socket.IO running on http://localhost:${env.port}`);
  });
};

startServer().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
