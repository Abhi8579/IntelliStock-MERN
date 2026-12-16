import { connectDB, disconnectDB } from '../config/db.js';
import { runSeed } from './seedData.js';

const main = async () => {
  await connectDB();
  await runSeed();
  await disconnectDB();
  process.exit(0);
};

main().catch((err) => {
  console.error('[Seed Error]', err);
  process.exit(1);
});
