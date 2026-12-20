import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Deployment from '../models/Deployment.js';
import Service from '../models/Service.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { canTransitionDeployment } from '../utils/transitions.js';
import { draftReleaseNotes } from '../services/gemini.js';

const router = Router();
const create = z.object({ service: z.string().regex(/^[a-f\d]{24}$/i), version: z.string().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/), environment: z.enum(['dev', 'staging', 'production']), commitSha: z.string().regex(/^[a-f\d]{7,40}$/i).optional(), notes: z.string().max(1000).optional() }).strict();
router.post('/draft-notes', asyncHandler(async (req, res) => {
  const input = z.object({ version: z.string().max(40), environment: z.enum(['dev', 'staging', 'production']), notes: z.string().trim().min(1).max(1000) }).strict().parse(req.body);
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ success: false, error: { code: 'UNAVAILABLE', message: 'Gemini is not configured on the server.' } });
  try {
    const notes = await draftReleaseNotes(input);
    return res.json({ success: true, data: { notes } });
  } catch {
    return res.status(502).json({ success: false, error: { code: 'PROVIDER_ERROR', message: 'Gemini could not generate a draft. Try again later.' } });
  }
}));
router.get('/', asyncHandler(async (req, res) => {
  const query = z.object({ service: z.string().regex(/^[a-f\d]{24}$/i).optional(), environment: z.enum(['dev', 'staging', 'production']).optional(), status: z.enum(['pending', 'success', 'failed', 'rolled_back']).optional(), from: z.coerce.date().optional(), to: z.coerce.date().optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(10) }).refine(q => !q.from || !q.to || q.from <= q.to, 'From must be before or equal to to.').parse(req.query);
  const filter = Object.fromEntries(Object.entries(query).filter(([key, value]) => ['service', 'environment', 'status'].includes(key) && value));
  if (query.from || query.to) filter.createdAt = { ...(query.from && { $gte: query.from }), ...(query.to && { $lte: query.to }) };
  const [data, total] = await Promise.all([Deployment.find(filter).populate('service', 'name').populate('deployedBy', 'name').sort({ createdAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(), Deployment.countDocuments(filter)]);
  res.json({ success: true, data, meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } });
}));
router.post('/', asyncHandler(async (req, res) => {
  const body = create.parse(req.body); const service = await Service.findById(body.service).lean();
  if (!service) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Service not found.' } });
  if (service.status !== 'active') return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'Cannot deploy to an archived service.' } });
  if (await Deployment.exists({ service: body.service, environment: body.environment, version: body.version })) return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: `Version ${body.version} already deployed to ${body.environment}.` } });
  const data = await Deployment.create({ ...body, deployedBy: req.user._id }); res.status(201).json({ success: true, data });
}));
router.get('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Invalid deployment ID.' } });
  const data = await Deployment.findById(req.params.id).populate('service', 'name').populate('deployedBy', 'name').lean();
  if (!data) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Deployment not found.' } }); res.json({ success: true, data });
}));
router.patch('/:id/status', asyncHandler(async (req, res) => {
  const { status } = z.object({ status: z.enum(['pending', 'success', 'failed', 'rolled_back']) }).strict().parse(req.body);
  const data = await Deployment.findById(req.params.id); if (!data) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Deployment not found.' } });
  if (String(data.deployedBy) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You can only update deployments you created.' } });
  if (!canTransitionDeployment(data.status, status)) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: `Cannot move deployment from ${data.status} to ${status}.` } });
  data.status = status; if (status !== 'pending' && !data.finishedAt) data.finishedAt = new Date(); await data.save(); res.json({ success: true, data });
}));
export default router;
