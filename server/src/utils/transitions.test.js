import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransitionDeployment, canTransitionIncident } from './transitions.js';

test('deployment lifecycle allows only pending completion and success rollback', () => {
  assert.equal(canTransitionDeployment('pending', 'success'), true);
  assert.equal(canTransitionDeployment('pending', 'failed'), true);
  assert.equal(canTransitionDeployment('success', 'rolled_back'), true);
  assert.equal(canTransitionDeployment('failed', 'success'), false);
  assert.equal(canTransitionDeployment('rolled_back', 'pending'), false);
});

test('only admins may reopen resolved incidents', () => {
  assert.equal(canTransitionIncident('open', 'investigating', 'engineer'), true);
  assert.equal(canTransitionIncident('investigating', 'resolved', 'engineer'), true);
  assert.equal(canTransitionIncident('resolved', 'investigating', 'engineer'), false);
  assert.equal(canTransitionIncident('resolved', 'investigating', 'admin'), true);
});
