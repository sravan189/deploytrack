import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import Service from './models/Service.js';
import Deployment from './models/Deployment.js';
import Incident from './models/Incident.js';

await mongoose.connect(process.env.MONGODB_URI);
const admin = await User.findOneAndUpdate({ email: 'admin@deploytrack.dev' }, { name: 'Alex Morgan', email: 'admin@deploytrack.dev', passwordHash: await bcrypt.hash('DeployTrack2026!', 12), role: 'admin' }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
const engineer = await User.findOneAndUpdate({ email: 'engineer@deploytrack.dev' }, { name: 'Jordan Rivera', email: 'engineer@deploytrack.dev', passwordHash: await bcrypt.hash('DeployTrack2026!', 12), role: 'engineer' }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
for (const item of [
  { name: 'API Gateway', description: 'Public API routing and traffic management.', techStack: ['Node.js', 'Express'] },
  { name: 'Payments Service', description: 'Payment orchestration and transaction lifecycle.', techStack: ['Node.js', 'MongoDB'] },
  { name: 'Identity Platform', description: 'Authentication, authorization, and identity.', techStack: ['React', 'Node.js'] },
  { name: 'Event Pipeline', description: 'Asynchronous event ingestion and delivery.', techStack: ['Node.js', 'Redis'] },
]) {
  const service = await Service.findOneAndUpdate({ name: item.name }, { ...item, createdBy: admin._id }, { upsert: true, returnDocument: 'after' });
  if (!(await Deployment.exists({ service: service._id, environment: 'production', version: '2.4.0' }))) await Deployment.create({ service: service._id, version: '2.4.0', environment: 'production', status: 'success', notes: 'Seeded sample release.', deployedBy: engineer._id, finishedAt: new Date() });
  if (item.name === 'API Gateway' && !(await Deployment.exists({ service: service._id, environment: 'staging', version: '2.4.1' }))) await Deployment.create({ service: service._id, version: '2.4.1', environment: 'staging', status: 'failed', notes: 'Readiness probe failed during staging rollout.', deployedBy: engineer._id, finishedAt: new Date() });
  if (item.name === 'Payments Service' && !(await Incident.exists({ service: service._id, title: 'Elevated payment latency' }))) {
    const relatedDeployment = await Deployment.findOne({ service: service._id, environment: 'production', version: '2.4.0' });
    await Incident.create({ service: service._id, relatedDeployment: relatedDeployment?._id, title: 'Elevated payment latency', description: 'P95 transaction latency crossed the 800 ms service objective after the latest traffic increase.', severity: 'high', status: 'investigating', reportedBy: engineer._id });
  }
}
console.log('Seed complete. Demo accounts: admin@deploytrack.dev / engineer@deploytrack.dev (password: DeployTrack2026!)');
await mongoose.disconnect();
