import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Service from '../models/Service.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();
const input = z.object({ name: z.string().trim().min(2).max(60), description: z.string().max(500).optional(), repoUrl: z.union([z.literal(''), z.string().url().max(300)]).optional(), ownerTeam: z.string().trim().max(60).optional(), criticality: z.enum(['tier1', 'tier2', 'tier3']).optional(), availabilityTarget: z.coerce.number().min(99).max(99.999).optional(), techStack: z.array(z.string().trim().min(1).max(30)).max(12).optional() }).strict();
const list = z.object({ q: z.string().max(100).optional(), status: z.enum(['active', 'archived']).optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(10) });
router.get('/', asyncHandler(async (req, res) => {
  const q = list.parse(req.query); const filter = { status: q.status || 'active' };
  if (q.q?.trim()) filter.name = { $regex: q.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const [data, total] = await Promise.all([Service.find(filter).sort({ updatedAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).lean(), Service.countDocuments(filter)]);
  res.json({ success: true, data, meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } });
}));
router.post('/', asyncHandler(async (req, res) => {
  const body = input.parse(req.body); const service = await Service.create({ ...body, createdBy: req.user._id });
  res.status(201).json({ success: true, data: service });
}));
router.get('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Invalid service ID.' } });
  const data = await Service.findById(req.params.id).lean();
  if (!data) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Service not found.' } });
  res.json({ success: true, data });
}));
router.patch('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Invalid service ID.' } });
  const body = input.partial().parse(req.body); if (!Object.keys(body).length) return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Provide at least one field.' } });
  const service = await Service.findById(req.params.id); if (!service) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Service not found.' } });
  if (String(service.createdBy) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You can only edit services you created.' } });
  Object.assign(service, body); await service.save(); res.json({ success: true, data: service });
}));
router.patch('/:id/archive', requireRole('admin'), asyncHandler(async (req, res) => {
  const service = await Service.findByIdAndUpdate(req.params.id, { status: 'archived' }, { returnDocument: 'after', runValidators: true });
  if (!service) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Service not found.' } });
  res.json({ success: true, data: service });
}));
export default router;
