import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from './app.js';
import User from './models/User.js';
import Service from './models/Service.js';
import Deployment from './models/Deployment.js';
import Incident from './models/Incident.js';

const secret = 'route-test-secret-with-more-than-thirty-two-characters';
const userId = '64b000000000000000000001';
const serviceId = '64b000000000000000000002';
const deploymentId = '64b000000000000000000003';
process.env.JWT_SECRET = secret;

function authorize(t, role = 'engineer') {
  const user = { _id: userId, name: 'Test Engineer', email: 'test@example.test', role };
  t.mock.method(User, 'findById', () => ({
    select: () => ({ lean: async () => user }),
  }));
  return jwt.sign({ sub: userId }, secret, { expiresIn: '1h' });
}

function bearer(token) {
  return { Authorization: `Bearer ${token}` };
}

test('service creation rejects invalid input before writing', async (t) => {
  const token = authorize(t);
  const create = t.mock.method(Service, 'create', async () => assert.fail('invalid service must not be written'));

  const response = await request(app).post('/api/services').set(bearer(token)).send({ name: 'x' });

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  assert.equal(create.mock.callCount(), 0);
});

test('service list rejects invalid pagination before querying', async (t) => {
  const token = authorize(t);
  const find = t.mock.method(Service, 'find', () => assert.fail('invalid query must not reach persistence'));

  const response = await request(app).get('/api/services?page=0&limit=101').set(bearer(token));

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  assert.equal(find.mock.callCount(), 0);
});

test('engineers cannot archive services', async (t) => {
  const token = authorize(t);
  const archive = t.mock.method(Service, 'findByIdAndUpdate', async () => assert.fail('engineer must be blocked first'));

  const response = await request(app).patch(`/api/services/${serviceId}/archive`).set(bearer(token));

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, 'FORBIDDEN');
  assert.equal(archive.mock.callCount(), 0);
});

test('admin can archive a service', async (t) => {
  const token = authorize(t, 'admin');
  const archived = { _id: serviceId, name: 'Gateway', status: 'archived' };
  const archive = t.mock.method(Service, 'findByIdAndUpdate', async () => archived);

  const response = await request(app).patch(`/api/services/${serviceId}/archive`).set(bearer(token));

  assert.equal(response.status, 200);
  assert.equal(response.body.data.status, 'archived');
  assert.equal(archive.mock.callCount(), 1);
});

test('deployment creation rejects an archived service', async (t) => {
  const token = authorize(t);
  t.mock.method(Service, 'findById', () => ({ lean: async () => ({ status: 'archived' }) }));
  const create = t.mock.method(Deployment, 'create', async () => assert.fail('archived service must not deploy'));

  const response = await request(app).post('/api/deployments').set(bearer(token)).send({
    service: serviceId, version: '2.1.0', environment: 'production',
  });

  assert.equal(response.status, 409);
  assert.equal(response.body.error.code, 'CONFLICT');
  assert.equal(create.mock.callCount(), 0);
});

test('deployment creation rejects a duplicate service, environment and version', async (t) => {
  const token = authorize(t);
  t.mock.method(Service, 'findById', () => ({ lean: async () => ({ status: 'active' }) }));
  t.mock.method(Deployment, 'exists', async () => true);
  const create = t.mock.method(Deployment, 'create', async () => assert.fail('duplicate release must not be written'));

  const response = await request(app).post('/api/deployments').set(bearer(token)).send({
    service: serviceId, version: '2.1.0', environment: 'production',
  });

  assert.equal(response.status, 409);
  assert.match(response.body.error.message, /already deployed/);
  assert.equal(create.mock.callCount(), 0);
});

test('failed deployment cannot transition back to success', async (t) => {
  const token = authorize(t);
  const deployment = { status: 'failed', deployedBy: userId, save: async () => assert.fail('invalid transition must not save') };
  t.mock.method(Deployment, 'findById', async () => deployment);

  const response = await request(app).patch(`/api/deployments/${deploymentId}/status`).set(bearer(token)).send({ status: 'success' });

  assert.equal(response.status, 400);
  assert.match(response.body.error.message, /Cannot move deployment/);
});

test('incident cannot link a deployment from another service', async (t) => {
  const token = authorize(t);
  t.mock.method(Service, 'exists', async () => true);
  t.mock.method(Deployment, 'exists', async () => false);
  const create = t.mock.method(Incident, 'create', async () => assert.fail('invalid link must not be written'));

  const response = await request(app).post('/api/incidents').set(bearer(token)).send({
    service: serviceId, relatedDeployment: deploymentId, title: 'API unavailable', severity: 'high',
  });

  assert.equal(response.status, 400);
  assert.match(response.body.error.message, /must belong to the selected service/);
  assert.equal(create.mock.callCount(), 0);
});

test('engineers cannot delete incidents', async (t) => {
  const token = authorize(t);
  const remove = t.mock.method(Incident, 'findByIdAndDelete', async () => assert.fail('engineer must be blocked first'));

  const response = await request(app).delete(`/api/incidents/${deploymentId}`).set(bearer(token));

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, 'FORBIDDEN');
  assert.equal(remove.mock.callCount(), 0);
});
