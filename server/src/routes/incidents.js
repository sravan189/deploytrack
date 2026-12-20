import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Incident from '../models/Incident.js';
import Deployment from '../models/Deployment.js';
import Service from '../models/Service.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireRole } from '../middleware/auth.js';
import { canTransitionIncident } from '../utils/transitions.js';

const router = Router();
const create = z.object({ service: z.string().regex(/^[a-f\d]{24}$/i), title: z.string().trim().min(3).max(120), description: z.string().max(2000).optional(), severity: z.enum(['low', 'medium', 'high', 'critical']), relatedDeployment: z.string().regex(/^[a-f\d]{24}$/i).optional() }).strict();
router.get('/', asyncHandler(async (req, res) => {
  const query = z.object({ service: z.string().regex(/^[a-f\d]{24}$/i).optional(), severity: z.enum(['low', 'medium', 'high', 'critical']).optional(), status: z.enum(['open', 'investigating', 'resolved']).optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(10) }).parse(req.query);
  const filter = Object.fromEntries(Object.entries(query).filter(([key, value]) => ['service', 'severity', 'status'].includes(key) && value)); const [data, total] = await Promise.all([Incident.find(filter).populate('service', 'name').populate('relatedDeployment', 'version environment status').populate('reportedBy', 'name').sort({ updatedAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(), Incident.countDocuments(filter)]);
  res.json({ success: true, data, meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } });
}));
router.post('/', asyncHandler(async (req, res) => {
  const body = create.parse(req.body); if (!(await Service.exists({ _id: body.service }))) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Service not found.' } });
  if (body.relatedDeployment && !(await Deployment.exists({ _id: body.relatedDeployment, service: body.service }))) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'The linked deployment must belong to the selected service.' } });
  const data = await Incident.create({ ...body, reportedBy: req.user._id }); res.status(201).json({ success: true, data });
}));
router.get('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Invalid incident ID.' } });
  const data = await Incident.findById(req.params.id).populate('service', 'name').populate('relatedDeployment', 'version environment status').lean();
  if (!data) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Incident not found.' } }); res.json({ success: true, data });
}));
router.patch('/:id', asyncHandler(async (req, res) => {
  const body = z.object({ title: z.string().trim().min(3).max(120).optional(), description: z.string().max(2000).optional(), severity: z.enum(['low', 'medium', 'high', 'critical']).optional(), status: z.enum(['open', 'investigating', 'resolved']).optional(), resolutionNotes: z.string().trim().max(2000).optional() }).strict().parse(req.body);
  if (!Object.keys(body).length) return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Provide at least one field.' } });
  const incident = await Incident.findById(req.params.id); if (!incident) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Incident not found.' } });
  if (String(incident.reportedBy) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You can only edit incidents you reported.' } });
  if (body.status && body.status !== incident.status && !canTransitionIncident(incident.status, body.status, req.user.role)) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: `Cannot move incident from ${incident.status} to ${body.status}.` } });
  Object.assign(incident, body); if (body.status === 'resolved') incident.resolvedAt = new Date(); if (body.status === 'investigating' && incident.resolvedAt) incident.resolvedAt = null; await incident.save(); res.json({ success: true, data: incident });
}));
router.delete('/:id', requireRole('admin'), asyncHandler(async (req, res) => { const item = await Incident.findByIdAndDelete(req.params.id); if (!item) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Incident not found.' } }); res.status(204).end(); }));
export default router;
