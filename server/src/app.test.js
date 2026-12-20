import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from './app.js';

test('health endpoint is public', async () => {
  const response = await request(app).get('/api/health');
  assert.equal(response.status, 503);
  assert.equal(response.body.data.database, 'disconnected');
});

test('protected resources reject missing bearer tokens', async () => {
  const response = await request(app).get('/api/services');
  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, 'UNAUTHORIZED');
});

test('unknown routes use the shared error envelope', async () => {
  const response = await request(app).get('/api/does-not-exist');
  assert.equal(response.status, 404);
  assert.equal(response.body.error.code, 'NOT_FOUND');
});

test('registration rejects short passwords before any database access', async () => {
  const response = await request(app).post('/api/auth/register').send({ name: 'Dev', email: 'dev@example.test', password: 'short' });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('registration rejects unknown fields instead of accepting role escalation', async () => {
  const response = await request(app).post('/api/auth/register').send({
    name: 'Dev User', email: 'dev@example.test', password: 'long-enough-password', role: 'admin',
  });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('login rejects malformed email before database access', async () => {
  const response = await request(app).post('/api/auth/login').send({ email: 'invalid', password: 'long-enough-password' });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('protected resources reject malformed bearer tokens without querying MongoDB', async () => {
  const response = await request(app).get('/api/services').set('Authorization', 'Bearer invalid-token');
  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, 'UNAUTHORIZED');
});
