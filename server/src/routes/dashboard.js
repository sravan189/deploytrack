import { Router } from 'express';
import Service from '../models/Service.js';
import Deployment from '../models/Deployment.js';
import Incident from '../models/Incident.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
router.get('/summary', asyncHandler(async (req, res) => {
  const [services, deployments, openIncidents, outcomes, byEnvironment, bySeverity, recentDeployments] = await Promise.all([
    Service.countDocuments({ status: 'active' }), Deployment.countDocuments(), Incident.countDocuments({ status: { $ne: 'resolved' } }),
    Deployment.aggregate([{ $match: { status: { $in: ['success', 'failed', 'rolled_back'] } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Deployment.aggregate([{ $group: { _id: '$environment', count: { $sum: 1 } } }]),
    Incident.aggregate([{ $match: { status: { $ne: 'resolved' } } }, { $group: { _id: '$severity', count: { $sum: 1 } } }]),
    Deployment.find().populate('service', 'name').populate('deployedBy', 'name').sort({ createdAt: -1 }).limit(5).lean(),
  ]);
  const result = Object.fromEntries(outcomes.map(row => [row._id, row.count])); const total = Object.values(result).reduce((a, b) => a + b, 0);
  res.json({ success: true, data: { totals: { services, deployments, openIncidents }, deploymentSuccessRate: total ? Number(((result.success || 0) / total * 100).toFixed(1)) : 0, deploymentsByEnvironment: Object.fromEntries(['dev', 'staging', 'production'].map(key => [key, byEnvironment.find(row => row._id === key)?.count || 0])), openIncidentsBySeverity: Object.fromEntries(['low', 'medium', 'high', 'critical'].map(key => [key, bySeverity.find(row => row._id === key)?.count || 0])), recentDeployments } });
}));
export default router;
