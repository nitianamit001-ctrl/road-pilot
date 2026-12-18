import { startServer } from './server.js';

startServer().catch((err) => {
  console.error('[FATAL] Failed to start RoadPilot Gateway:', err);
  process.exit(1);
});

