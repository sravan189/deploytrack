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

let mongo;
let token;
let serviceId;
let deploymentId;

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

  const service = await request(app).post('/api/services').set(auth).send({
    name: 'Gateway API', description: 'Public request gateway', techStack: ['Node.js', 'MongoDB'],
  });
  assert.equal(service.status, 201);
  serviceId = service.body.data._id;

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
  assert.equal(dashboard.body.data.deploymentsByEnvironment.production, 1);
  assert.equal(dashboard.body.data.periodDeployments, 1);
  assert.equal(dashboard.body.data.changeFailureRate, 100);
  assert.equal(dashboard.body.data.dailyDeployments.length, 30);
  assert.equal(dashboard.body.data.productionServices[0].posture, 'attention');
  assert.notEqual(dashboard.body.data.meanTimeToResolveHours, null);

  const storedRelease = await Deployment.findById(deploymentId).lean();
  const storedIncident = await Incident.findById(incidentId).lean();
  assert.equal(storedRelease.status, 'rolled_back');
  assert.equal(storedIncident.status, 'resolved');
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

  const archived = await request(app).patch(`/api/services/${serviceId}/archive`).set({ Authorization: `Bearer ${adminToken}` });
  assert.equal(archived.status, 200);
  assert.equal(archived.body.data.status, 'archived');

  const blockedRelease = await request(app).post('/api/deployments').set(auth).send({
    service: serviceId, version: '1.0.1', environment: 'production',
  });
  assert.equal(blockedRelease.status, 409);
});
