import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const port = Number(process.env.DEMO_PORT) || 5050;
process.env.MONGOMS_DOWNLOAD_DIR = path.join(fileURLToPath(new URL('../', import.meta.url)), 'node_modules', '.cache', 'mongodb-binaries');
const mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
process.env.NODE_ENV = 'production';
process.env.MONGODB_URI = mongo.getUri('deploytrack_demo');
process.env.JWT_SECRET = 'deploytrack-local-demonstration-secret-32-bytes';
process.env.PORT = String(port);

await import('../server/src/seed.js');
await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
const { default: app } = await import('../server/src/app.js');
const server = app.listen(port, () => {
  console.log(`Local demonstration: http://localhost:${port}`);
  console.log('Sign in with admin@deploytrack.dev / DeployTrack2026!');
});

async function shutdown() {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
