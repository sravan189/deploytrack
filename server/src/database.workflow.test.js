import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.JWT_SECRET = 'integration-test-secret-with-at-least-thirty-two-characters';
process.env.MONGOMS_DOWNLOAD_DIR ||= resolve(dirname(fileURLToPath(import.meta.url)), '../../node_modules/.cache/mongodb-binaries');
const { default: app } = await import('./app.js');
const { default: User } = await import('./models/User.js');
const { default: Service } = await import('./models/Service.js');
const { default: Deployment } = await import('./models/Deployment.js');
const { default: Incident } = await import('./models/Incident.js');
const { default: ChangeRequest } = await import('./models/ChangeRequest.js');

let mongo;
let token;
let serviceId;
let deploymentId;
let changeId;

before(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  await mongoose.connect(mongo.getUri('deploytrack_test'));
  await Promise.all([User.init(), Service.init(), Deployment.init(), Incident.init()]);
});

after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

test('register, release, incident and dashboard workflows persist through MongoDB', async () => {
  const registration = await request(app).post('/api/auth/register').send({
    name: 'Integration Engineer',
    email: 'INTEGRATION@example.test',
    password: 'integration-password-123',
  });
  assert.equal(registration.status, 201);
  assert.equal(registration.body.data.user.email, 'integration@example.test');
  token = registration.body.data.token;
  const auth = { Authorization: `Bearer ${token}` };

  const duplicateAccount = await request(app).post('/api/auth/register').send({
    name: 'Duplicate Engineer',
    email: 'integration@example.test',
    password: 'integration-password-123',
  });
  assert.equal(duplicateAccount.status, 409);

  const wrongPassword = await request(app).post('/api/auth/login').send({
    email: 'integration@example.test', password: 'incorrect-password',
  });
  assert.equal(wrongPassword.status, 401);

  const currentUser = await request(app).get('/api/auth/me').set(auth);
  assert.equal(currentUser.status, 200);
  assert.equal(currentUser.body.data.user.email, 'integration@example.test');

  const emptyDashboard = await request(app).get('/api/dashboard/summary').set(auth);
  assert.equal(emptyDashboard.status, 200);
  assert.equal(emptyDashboard.body.data.completedReleases, 0);
  assert.equal(emptyDashboard.body.data.changeFailureRate, null);

  const service = await request(app).post('/api/services').set(auth).send({
    name: 'Gateway API', description: 'Public request gateway', ownerTeam: 'Platform Engineering', criticality: 'tier1', availabilityTarget: 99.95, techStack: ['Node.js', 'MongoDB'],
  });
  assert.equal(service.status, 201);
  serviceId = service.body.data._id;
  assert.equal(service.body.data.ownerTeam, 'Platform Engineering');
  assert.equal(service.body.data.availabilityTarget, 99.95);

  const duplicateService = await request(app).post('/api/services').set(auth).send({ name: 'gateway api' });
  assert.equal(duplicateService.status, 409);

  const serviceList = await request(app).get('/api/services?q=GATEWAY&page=1&limit=5').set(auth);
  assert.equal(serviceList.status, 200);
  assert.equal(serviceList.body.data.length, 1);
  assert.equal(serviceList.body.meta.total, 1);
  const search = await request(app).get('/api/search?q=Gateway').set(auth);
  assert.equal(search.status, 200);
  assert.equal(search.body.data[0].kind, 'service');
  assert.equal(search.body.data[0].title, 'Gateway API');

  const invalidRelease = await request(app).post('/api/deployments').set(auth).send({
    service: serviceId, version: 'v1', environment: 'production',
  });
  assert.equal(invalidRelease.status, 400);

  const release = await request(app).post('/api/deployments').set(auth).send({
    service: serviceId,
    version: '1.0.0',
    environment: 'production',
    notes: 'First production release',
  });
  assert.equal(release.status, 201);
  deploymentId = release.body.data._id;

  const duplicateRelease = await request(app).post('/api/deployments').set(auth).send({
    service: serviceId, version: '1.0.0', environment: 'production',
  });
  assert.equal(duplicateRelease.status, 409);

  const success = await request(app).patch(`/api/deployments/${deploymentId}/status`).set(auth).send({ status: 'success' });
  assert.equal(success.status, 200);
  assert.ok(success.body.data.finishedAt);
  const rollback = await request(app).patch(`/api/deployments/${deploymentId}/status`).set(auth).send({ status: 'rolled_back' });
  assert.equal(rollback.status, 200);

  const proposal = await request(app).post('/api/changes').set(auth).send({
    service: serviceId,
    title: 'Rotate the public signing key',
    summary: 'Replace the public signing key, verify token validation against the new key, and keep the previous key available through the rollback window.',
    environment: 'production', category: 'security', impact: 'high', plannedFor: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    commitSha: 'a123456', controls: { testsPassed: false, stagingVerified: true, monitoringReady: true },
    rollbackPlan: 'Restore the previous key in the key store, roll traffic back to the last stable release, and verify authentication failures return to baseline.',
  });
  assert.equal(proposal.status, 201);
  changeId = proposal.body.data._id;
  assert.equal(proposal.body.data.risk.tier, 'high');
  assert.ok(proposal.body.data.risk.drivers.includes('Automated tests not confirmed'));
  const blockedSubmit = await request(app).post(`/api/changes/${changeId}/submit`).set(auth);
  assert.equal(blockedSubmit.status, 400);
  const updatedProposal = await request(app).patch(`/api/changes/${changeId}`).set(auth).send({ controls: { testsPassed: true, stagingVerified: true, monitoringReady: true } });
  assert.equal(updatedProposal.status, 200);
  const submittedProposal = await request(app).post(`/api/changes/${changeId}/submit`).set(auth);
  assert.equal(submittedProposal.status, 200);
  assert.equal(submittedProposal.body.data.status, 'in_review');
  const changeSummary = await request(app).get('/api/changes/summary').set(auth);
  assert.equal(changeSummary.status, 200);
  assert.equal(changeSummary.body.data.inReview, 1);
  assert.equal(changeSummary.body.data.highRisk, 1);

  const incident = await request(app).post('/api/incidents').set(auth).send({
    service: serviceId,
    relatedDeployment: deploymentId,
    title: 'Elevated gateway errors',
    description: 'The release increased upstream failures.',
    severity: 'high',
  });
  assert.equal(incident.status, 201);
  const incidentId = incident.body.data._id;

  const investigating = await request(app).patch(`/api/incidents/${incidentId}`).set(auth).send({ status: 'investigating' });
  assert.equal(investigating.status, 200);
  const missingResolution = await request(app).patch(`/api/incidents/${incidentId}`).set(auth).send({ status: 'resolved' });
  assert.equal(missingResolution.status, 400);
  const resolved = await request(app).patch(`/api/incidents/${incidentId}`).set(auth).send({
    status: 'resolved', resolutionNotes: 'Rolled back release 1.0.0 and verified recovery.',
  });
  assert.equal(resolved.status, 200);
  assert.ok(resolved.body.data.resolvedAt);

  const dashboard = await request(app).get('/api/dashboard/summary').set(auth);
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.data.totals.services, 1);
  assert.equal(dashboard.body.data.totals.deployments, 1);
  assert.equal(dashboard.body.data.totals.openIncidents, 0);
  assert.equal(dashboard.body.data.totals.pendingReviews, 1);
  assert.equal(dashboard.body.data.deploymentsByEnvironment.production, 1);
  assert.equal(dashboard.body.data.periodDeployments, 1);
  assert.equal(dashboard.body.data.changeFailureRate, 100);
  assert.equal(dashboard.body.data.completedReleases, 1);
  assert.equal(dashboard.body.data.dailyDeployments.length, 30);
  assert.equal(dashboard.body.data.productionServices[0].posture, 'attention');
  assert.ok(dashboard.body.data.productionServices[0].lastActivityAt);
  assert.notEqual(dashboard.body.data.meanTimeToResolveHours, null);

  const storedRelease = await Deployment.findById(deploymentId).lean();
  const storedIncident = await Incident.findById(incidentId).lean();
  const storedChange = await ChangeRequest.findById(changeId).lean();
  assert.equal(storedRelease.status, 'rolled_back');
  assert.equal(storedIncident.status, 'resolved');
  assert.deepEqual(storedChange.events.map(event => event.type), ['proposed', 'edited', 'submitted']);
});

test('MongoDB-backed uniqueness and role checks reject forbidden writes', async () => {
  const auth = { Authorization: `Bearer ${token}` };
  const service = await Service.findById(serviceId).lean();
  assert.equal(service.name, 'Gateway API');

  const engineerArchive = await request(app).patch(`/api/services/${serviceId}/archive`).set(auth);
  assert.equal(engineerArchive.status, 403);

  const engineer = await User.findById(service.createdBy).lean();
  const admin = await User.create({ name: 'Integration Admin', email: 'admin@example.test', passwordHash: 'test-hash', role: 'admin' });
  const adminToken = jwt.sign({ sub: admin.id }, process.env.JWT_SECRET, { expiresIn: '1h' });
  assert.equal(engineer.role, 'engineer');

  const engineerDecision = await request(app).post(`/api/changes/${changeId}/decision`).set(auth).send({ decision: 'approve', note: 'All three validation controls are confirmed.' });
  assert.equal(engineerDecision.status, 403);
  const approved = await request(app).post(`/api/changes/${changeId}/decision`).set({ Authorization: `Bearer ${adminToken}` }).send({ decision: 'approve', note: 'Controls and rollback plan reviewed; approval recorded.' });
  assert.equal(approved.status, 200);
  assert.equal(approved.body.data.status, 'approved');
  assert.equal(approved.body.data.events.at(-1).type, 'approved');
  const adminProposal = await request(app).post('/api/changes').set({ Authorization: `Bearer ${adminToken}` }).send({
    service: serviceId,
    title: 'Update the internal service discovery records',
    summary: 'Update service discovery records and verify that the internal clients continue to resolve each active endpoint after the change.',
    environment: 'staging', category: 'maintenance', impact: 'low', plannedFor: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
    controls: { testsPassed: true, stagingVerified: true, monitoringReady: true },
    rollbackPlan: 'Restore the previous service discovery configuration and verify internal client requests against the prior endpoint set.',
  });
  assert.equal(adminProposal.status, 201);
  const adminSubmission = await request(app).post(`/api/changes/${adminProposal.body.data._id}/submit`).set({ Authorization: `Bearer ${adminToken}` });
  assert.equal(adminSubmission.status, 200);
  const selfApproval = await request(app).post(`/api/changes/${adminProposal.body.data._id}/decision`).set({ Authorization: `Bearer ${adminToken}` }).send({ decision: 'approve', note: 'Approve my own change after reviewing the controls.' });
  assert.equal(selfApproval.status, 403);

  const invalidChange = await request(app).get('/api/changes/not-an-object-id').set(auth);
  assert.equal(invalidChange.status, 400);
  const returnedProposal = await request(app).post('/api/changes').set(auth).send({
    service: serviceId,
    title: 'Adjust request timeout limits',
    summary: 'Raise the request timeout for a small group of internal clients and observe the latency budget before wider rollout.',
    environment: 'staging', category: 'maintenance', impact: 'moderate', plannedFor: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
    controls: { testsPassed: true, stagingVerified: true, monitoringReady: true },
    rollbackPlan: 'Restore the previous timeout values and verify that the client error rate is within the existing service baseline.',
  });
  assert.equal(returnedProposal.status, 201);
  const scoreAtDraft = returnedProposal.body.data.risk.score;
  const newFailure = await request(app).post('/api/deployments').set(auth).send({ service: serviceId, version: '1.0.2', environment: 'production' });
  assert.equal(newFailure.status, 201);
  const failedRelease = await request(app).patch(`/api/deployments/${newFailure.body.data._id}/status`).set(auth).send({ status: 'failed' });
  assert.equal(failedRelease.status, 200);
  const returnedSubmission = await request(app).post(`/api/changes/${returnedProposal.body.data._id}/submit`).set(auth);
  assert.equal(returnedSubmission.status, 200);
  assert.ok(returnedSubmission.body.data.risk.score > scoreAtDraft);
  const requestChanges = await request(app).post(`/api/changes/${returnedProposal.body.data._id}/decision`).set({ Authorization: `Bearer ${adminToken}` }).send({ decision: 'request_changes', note: 'Add a specific rollback signal and monitoring threshold before scheduling.' });
  assert.equal(requestChanges.status, 200);
  assert.equal(requestChanges.body.data.status, 'changes_requested');
  const editReturned = await request(app).patch(`/api/changes/${returnedProposal.body.data._id}`).set(auth).send({ summary: 'Raise the request timeout for a small group of internal clients, confirm the alert threshold, and observe the latency budget before wider rollout.' });
  assert.equal(editReturned.status, 200);
  const resubmit = await request(app).post(`/api/changes/${returnedProposal.body.data._id}/submit`).set(auth);
  assert.equal(resubmit.status, 200);
  assert.deepEqual(resubmit.body.data.events.map(event => event.type), ['proposed', 'submitted', 'changes_requested', 'edited', 'submitted']);

  const archived = await request(app).patch(`/api/services/${serviceId}/archive`).set({ Authorization: `Bearer ${adminToken}` });
  assert.equal(archived.status, 200);
  assert.equal(archived.body.data.status, 'archived');

  const blockedRelease = await request(app).post('/api/deployments').set(auth).send({
    service: serviceId, version: '1.0.1', environment: 'production',
  });
  assert.equal(blockedRelease.status, 409);
});
