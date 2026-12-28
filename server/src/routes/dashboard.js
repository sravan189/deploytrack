import { Router } from 'express';
import { z } from 'zod';
import Service from '../models/Service.js';
import Deployment from '../models/Deployment.js';
import Incident from '../models/Incident.js';
import ChangeRequest from '../models/ChangeRequest.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
const environments = ['dev', 'staging', 'production'];
const severities = ['low', 'medium', 'high', 'critical'];

router.get('/summary', asyncHandler(async (req, res) => {
  const { days } = z.object({ days: z.coerce.number().int().refine(value => [7, 30, 90].includes(value), 'Days must be 7, 30 or 90.').default(30) }).parse(req.query);
  const periodStart = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [services, allDeployments, periodDeployments, openIncidents, pendingReviews, outcomes, byEnvironment, bySeverity, recentDeployments, dailyRows, incidentPreview, activeServices, resolutionStats, upcomingChanges] = await Promise.all([
    Service.countDocuments({ status: 'active' }),
    Deployment.countDocuments(),
    Deployment.countDocuments({ createdAt: { $gte: periodStart } }),
    Incident.countDocuments({ status: { $ne: 'resolved' } }),
    ChangeRequest.countDocuments({ status: 'in_review' }),
    Deployment.aggregate([
      { $match: { createdAt: { $gte: periodStart }, status: { $in: ['success', 'failed', 'rolled_back'] } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Deployment.aggregate([{ $group: { _id: '$environment', count: { $sum: 1 } } }]),
    Incident.aggregate([
      { $match: { status: { $ne: 'resolved' } } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Deployment.find().populate('service', 'name').populate('deployedBy', 'name').sort({ createdAt: -1 }).limit(5).lean(),
    Deployment.aggregate([
      { $match: { createdAt: { $gte: periodStart } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } }, count: { $sum: 1 } } },
    ]),
    Incident.find({ status: { $ne: 'resolved' } }).populate('service', 'name').sort({ createdAt: -1 }).limit(5).lean(),
    Service.find({ status: 'active' }).sort({ name: 1 }).limit(8).lean(),
    Incident.aggregate([
      { $match: { status: 'resolved', resolvedAt: { $gte: periodStart } } },
      { $group: { _id: null, hours: { $avg: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3_600_000] } } } },
    ]),
    ChangeRequest.find({ status: { $in: ['in_review', 'approved'] }, plannedFor: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }).populate('service', 'name').populate('proposedBy', 'name').sort({ plannedFor: 1 }).limit(5).lean(),
  ]);

  const productionReleases = activeServices.length
    ? await Deployment.find({ service: { $in: activeServices.map(service => service._id) }, environment: 'production' }).sort({ createdAt: -1 }).lean()
    : [];
  const latestByService = new Map();
  for (const release of productionReleases) {
    if (!latestByService.has(String(release.service))) latestByService.set(String(release.service), release);
  }
  const productionServices = activeServices.map(service => {
    const release = latestByService.get(String(service._id));
    const posture = !release ? 'unknown' : release.status === 'success' ? 'operational' : release.status === 'pending' ? 'deploying' : 'attention';
    return {
      _id: service._id,
      name: service.name,
      version: release?.version || null,
      status: release?.status || null,
      posture,
      lastActivityAt: release?.finishedAt || release?.startedAt || release?.createdAt || null,
    };
  });

  const outcomeCounts = Object.fromEntries(outcomes.map(row => [row._id, row.count]));
  const completedReleases = Object.values(outcomeCounts).reduce((sum, count) => sum + count, 0);
  const failedReleases = (outcomeCounts.failed || 0) + (outcomeCounts.rolled_back || 0);
  const dateCounts = new Map(dailyRows.map(row => [row._id, row.count]));
  const dailyDeployments = Array.from({ length: days }, (_, index) => {
    const day = new Date();
    day.setUTCHours(0, 0, 0, 0);
    day.setUTCDate(day.getUTCDate() - (days - index - 1));
    const key = day.toISOString().slice(0, 10);
    return { date: key, count: dateCounts.get(key) || 0 };
  });

  res.json({
    success: true,
    data: {
      periodDays: days,
      totals: { services, deployments: allDeployments, openIncidents, pendingReviews },
      periodDeployments,
      completedReleases,
      changeFailureRate: completedReleases ? Number((failedReleases / completedReleases * 100).toFixed(1)) : null,
      deploymentSuccessRate: completedReleases ? Number(((outcomeCounts.success || 0) / completedReleases * 100).toFixed(1)) : null,
      meanTimeToResolveHours: resolutionStats[0] ? Number(resolutionStats[0].hours.toFixed(1)) : null,
      deploymentsByEnvironment: Object.fromEntries(environments.map(key => [key, byEnvironment.find(row => row._id === key)?.count || 0])),
      openIncidentsBySeverity: Object.fromEntries(severities.map(key => [key, bySeverity.find(row => row._id === key)?.count || 0])),
      dailyDeployments,
      recentDeployments,
      incidentPreview,
      productionServices,
      upcomingChanges,
    },
  });
}));

export default router;
