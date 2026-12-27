import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import Service from './models/Service.js';
import Deployment from './models/Deployment.js';
import Incident from './models/Incident.js';
import ChangeRequest from './models/ChangeRequest.js';

await mongoose.connect(process.env.MONGODB_URI);
const admin = await User.findOneAndUpdate({ email: 'admin@deploytrack.dev' }, { name: 'Alex Morgan', email: 'admin@deploytrack.dev', passwordHash: await bcrypt.hash('DeployTrack2026!', 12), role: 'admin' }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
const engineer = await User.findOneAndUpdate({ email: 'engineer@deploytrack.dev' }, { name: 'Jordan Rivera', email: 'engineer@deploytrack.dev', passwordHash: await bcrypt.hash('DeployTrack2026!', 12), role: 'engineer' }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
for (const item of [
  { name: 'API Gateway', description: 'Public API routing and traffic management.', ownerTeam: 'Platform Engineering', criticality: 'tier1', availabilityTarget: 99.95, techStack: ['Node.js', 'Express'] },
  { name: 'Payments Service', description: 'Payment orchestration and transaction lifecycle.', ownerTeam: 'Payments', criticality: 'tier1', availabilityTarget: 99.95, techStack: ['Node.js', 'MongoDB'] },
  { name: 'Identity Platform', description: 'Authentication, authorization, and identity.', ownerTeam: 'Identity', criticality: 'tier1', availabilityTarget: 99.95, techStack: ['React', 'Node.js'] },
  { name: 'Event Pipeline', description: 'Asynchronous event ingestion and delivery.', ownerTeam: 'Data Platform', criticality: 'tier2', availabilityTarget: 99.9, techStack: ['Node.js', 'Redis'] },
]) {
  const service = await Service.findOneAndUpdate({ name: item.name }, { ...item, createdBy: admin._id }, { upsert: true, returnDocument: 'after' });
  if (!(await Deployment.exists({ service: service._id, environment: 'production', version: '2.4.0' }))) await Deployment.create({ service: service._id, version: '2.4.0', environment: 'production', status: 'success', notes: 'Seeded sample release.', deployedBy: engineer._id, finishedAt: new Date() });
  if (item.name === 'API Gateway' && !(await Deployment.exists({ service: service._id, environment: 'staging', version: '2.4.1' }))) await Deployment.create({ service: service._id, version: '2.4.1', environment: 'staging', status: 'failed', notes: 'Readiness probe failed during staging rollout.', deployedBy: engineer._id, finishedAt: new Date() });
  if (item.name === 'Payments Service' && !(await Incident.exists({ service: service._id, title: 'Elevated payment latency' }))) {
    const relatedDeployment = await Deployment.findOne({ service: service._id, environment: 'production', version: '2.4.0' });
    await Incident.create({ service: service._id, relatedDeployment: relatedDeployment?._id, title: 'Elevated payment latency', description: 'P95 transaction latency crossed the 800 ms service objective after the latest traffic increase.', severity: 'high', status: 'investigating', reportedBy: engineer._id });
  }
}
const gateway = await Service.findOne({ name: 'API Gateway' });
if (!(await ChangeRequest.exists({ title: 'Route requests through the new edge pool' }))) {
  await ChangeRequest.create({
    service: gateway._id,
    title: 'Route requests through the new edge pool',
    summary: 'Move a small percentage of public API traffic to the new edge pool, verify latency and error rate, then continue the rollout if the service remains within its operating thresholds.',
    environment: 'production', category: 'infrastructure', impact: 'moderate', plannedFor: new Date(Date.now() + 2 * 60 * 60 * 1000),
    commitSha: '8b31c4e', controls: { testsPassed: true, stagingVerified: true, monitoringReady: false },
    rollbackPlan: 'Revert the traffic weight to the current edge pool and restore the last stable routing configuration. Confirm request success rate and p95 latency return to baseline before closing the change.',
    risk: { score: 79, tier: 'high', drivers: ['Targets production', 'Tier 1 service criticality', 'Moderate customer impact', 'Infrastructure change', 'Monitoring plan missing', '1 recent release failure'] },
    status: 'in_review', proposedBy: engineer._id, reviewer: null, reviewNote: '',
    events: [{ type: 'proposed', actor: engineer._id, message: 'Change proposal created.' }, { type: 'submitted', actor: engineer._id, message: 'Submitted for independent review.' }],
  });
}
console.log('Seed complete. Demo accounts: admin@deploytrack.dev / engineer@deploytrack.dev (password: DeployTrack2026!)');
await mongoose.disconnect();
