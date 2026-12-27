import { Router } from 'express';
import { z } from 'zod';
import Service from '../models/Service.js';
import Deployment from '../models/Deployment.js';
import Incident from '../models/Incident.js';
import ChangeRequest from '../models/ChangeRequest.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
router.get('/', asyncHandler(async (req, res) => {
  const { q } = z.object({ q: z.string().trim().min(2).max(80) }).parse(req.query);
  const pattern = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const expression = { $regex: pattern, $options: 'i' };
  const [services, deployments, incidents, changes] = await Promise.all([
    Service.find({ status: 'active', name: expression }).sort({ name: 1 }).limit(5).lean(),
    Deployment.find({ $or: [{ version: expression }, { commitSha: expression }] }).populate('service', 'name').sort({ createdAt: -1 }).limit(5).lean(),
    Incident.find({ title: expression }).populate('service', 'name').sort({ updatedAt: -1 }).limit(5).lean(),
    ChangeRequest.find({ title: expression }).populate('service', 'name').sort({ updatedAt: -1 }).limit(5).lean(),
  ]);
  const results = [
    ...services.map(item => ({ kind: 'service', id: item._id, title: item.name, detail: item.description || 'Service catalog', status: item.status })),
    ...deployments.map(item => ({ kind: 'deployment', id: item._id, title: `Release v${item.version}`, detail: `${item.service?.name || 'Service'} · ${item.environment}`, status: item.status, environment: item.environment })),
    ...incidents.map(item => ({ kind: 'incident', id: item._id, title: item.title, detail: `${item.service?.name || 'Service'} · ${item.severity} severity`, status: item.status, severity: item.severity })),
    ...changes.map(item => ({ kind: 'change', id: item._id, title: item.title, detail: `${item.service?.name || 'Service'} · ${item.environment} · ${item.risk?.tier || 'unrated'} risk`, status: item.status, risk: item.risk?.tier })),
  ];
  res.json({ success: true, data: results, meta: { query: q, total: results.length } });
}));
export default router;
