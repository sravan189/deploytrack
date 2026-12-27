import Deployment from '../models/Deployment.js';

export async function assessChangeRisk(input, service) {
  let score = input.environment === 'production' ? 30 : input.environment === 'staging' ? 12 : 0;
  const drivers = [];
  if (input.environment === 'production') drivers.push('Targets production');
  if (service?.criticality === 'tier1') { score += 10; drivers.push('Tier 1 service criticality'); }
  if (input.impact === 'high') { score += 25; drivers.push('High customer impact'); }
  else if (input.impact === 'moderate') { score += 12; drivers.push('Moderate customer impact'); }
  if (['data', 'security', 'infrastructure'].includes(input.category)) { score += 12; drivers.push(`${input.category[0].toUpperCase()}${input.category.slice(1)} change`); }
  for (const [key, label] of [['testsPassed', 'Automated tests not confirmed'], ['stagingVerified', 'Staging verification missing'], ['monitoringReady', 'Monitoring plan missing']]) {
    if (!input.controls?.[key]) { score += 10; drivers.push(label); }
  }
  const cutoff = new Date(Date.now() - 90 * 86_400_000);
  const recentFailures = await Deployment.countDocuments({ service: input.service, status: { $in: ['failed', 'rolled_back'] }, createdAt: { $gte: cutoff } });
  if (recentFailures > 0) { score += Math.min(15, recentFailures * 5); drivers.push(`${recentFailures} recent release failure${recentFailures === 1 ? '' : 's'}`); }
  score = Math.min(100, score);
  return { score, tier: score >= 65 ? 'high' : score >= 35 ? 'moderate' : 'low', drivers };
}
