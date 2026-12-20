import test from 'node:test';
import assert from 'node:assert/strict';
import User from './User.js';
import Service from './Service.js';
import Deployment from './Deployment.js';
import Incident from './Incident.js';

const objectId = '665f00000000000000000001';

test('user schema normalizes identity and never selects password hashes by default', () => {
  const user = new User({ name: 'Alex Morgan', email: '  ALEX@example.test ', passwordHash: 'hash' });
  assert.equal(user.email, 'alex@example.test');
  assert.equal(User.schema.path('passwordHash').options.select, false);
  assert.equal(user.role, 'engineer');
});

test('service schema rejects names that are too short', async () => {
  const service = new Service({ name: 'x', createdBy: objectId });
  await assert.rejects(service.validate(), (error) => error.errors.name?.kind === 'minlength');
});

test('service schema applies active status by default', () => {
  const service = new Service({ name: 'API Gateway', createdBy: objectId });
  assert.equal(service.status, 'active');
});

test('deployment schema rejects malformed semantic versions', async () => {
  const deployment = new Deployment({ service: objectId, version: 'release-one', environment: 'production', deployedBy: objectId });
  await assert.rejects(deployment.validate(), (error) => Boolean(error.errors.version));
});

test('deployment schema enforces a unique service, environment and version index', () => {
  const hasUniqueReleaseIndex = Deployment.schema.indexes().some(([fields, options]) =>
    fields.service === 1 && fields.environment === 1 && fields.version === 1 && options.unique === true,
  );
  assert.equal(hasUniqueReleaseIndex, true);
});

test('incident schema requires resolution notes before a resolved incident validates', async () => {
  const incident = new Incident({
    service: objectId,
    title: 'API latency spike',
    severity: 'high',
    status: 'resolved',
    reportedBy: objectId,
  });
  await assert.rejects(incident.validate(), (error) => /resolutionNotes/.test(error.message));
});

test('incident schema accepts a resolution when notes are supplied', async () => {
  const incident = new Incident({
    service: objectId,
    title: 'API latency spike',
    severity: 'high',
    status: 'resolved',
    resolutionNotes: 'Rolled back the slow release and verified normal latency.',
    reportedBy: objectId,
  });
  await assert.doesNotReject(incident.validate());
});
