import test from 'node:test';
import assert from 'node:assert/strict';
import { createIncidentSchema, updateIncidentSchema } from './validation.js';

const valid = { title: 'API latency spike', description: 'Elevated response times observed in production API.', service: 'API Gateway', severity: 'high', status: 'investigating', assignee: 'Alex Morgan' };
test('accepts valid incident payload', () => assert.equal(createIncidentSchema.safeParse(valid).success, true));
test('rejects too-short titles and unknown fields', () => {
  assert.equal(createIncidentSchema.safeParse({ ...valid, title: 'bad' }).success, false);
  assert.equal(createIncidentSchema.safeParse({ ...valid, admin: true }).success, false);
});
test('requires a non-empty patch with valid fields', () => {
  assert.equal(updateIncidentSchema.safeParse({}).success, false);
  assert.equal(updateIncidentSchema.safeParse({ status: 'resolved' }).success, true);
  assert.equal(updateIncidentSchema.safeParse({ status: 'other' }).success, false);
});
