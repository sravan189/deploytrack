const deploymentTransitions = Object.freeze({
  pending: ['success', 'failed'],
  success: ['rolled_back'],
  failed: [],
  rolled_back: [],
});

export function canTransitionDeployment(from, to) {
  return deploymentTransitions[from]?.includes(to) ?? false;
}

export function canTransitionIncident(from, to, role) {
  const transitions = {
    open: ['investigating'],
    investigating: ['resolved'],
    resolved: role === 'admin' ? ['investigating'] : [],
  };
  return transitions[from]?.includes(to) ?? false;
}
