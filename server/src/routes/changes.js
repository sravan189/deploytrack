import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import ChangeRequest from '../models/ChangeRequest.js';
import Deployment from '../models/Deployment.js';
import Service from '../models/Service.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();
router.param('id', (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Invalid change ID.' } });
  next();
});
const controlsSchema = z.object({ testsPassed: z.boolean(), stagingVerified: z.boolean(), monitoringReady: z.boolean() }).strict();
const fields = z.object({
  service: z.string().regex(/^[a-f\d]{24}$/i),
  title: z.string().trim().min(8).max(120),
  summary: z.string().trim().min(20).max(1600),
  environment: z.enum(['dev', 'staging', 'production']),
  category: z.enum(['feature', 'maintenance', 'data', 'security', 'infrastructure']),
  impact: z.enum(['low', 'moderate', 'high']),
  plannedFor: z.coerce.date(),
  commitSha: z.union([z.literal(''), z.string().regex(/^[a-f\d]{7,40}$/i)]).optional(),
  controls: controlsSchema,
  rollbackPlan: z.string().trim().min(20).max(1200),
}).strict();

async function calculateRisk(input, service) {
  let score = input.environment === 'production' ? 30 : input.environment === 'staging' ? 12 : 0;
  const drivers = [];
  if (input.environment === 'production') drivers.push('Targets production');
  if (service?.criticality === 'tier1') { score += 10; drivers.push('Tier 1 service criticality'); }
  if (input.impact === 'high') { score += 25; drivers.push('High customer impact'); }
  else if (input.impact === 'moderate') { score += 12; drivers.push('Moderate customer impact'); }
  if (['data', 'security', 'infrastructure'].includes(input.category)) { score += 12; drivers.push(`${input.category[0].toUpperCase()}${input.category.slice(1)} change`); }
  for (const [key, label] of [['testsPassed', 'Automated tests not confirmed'], ['stagingVerified', 'Staging verification missing'], ['monitoringReady', 'Monitoring plan missing']]) {
    if (!input.controls[key]) { score += 10; drivers.push(label); }
  }
  const cutoff = new Date(Date.now() - 90 * 86_400_000);
  const recentFailures = await Deployment.countDocuments({ service: input.service, status: { $in: ['failed', 'rolled_back'] }, createdAt: { $gte: cutoff } });
  if (recentFailures > 0) { score += Math.min(15, recentFailures * 5); drivers.push(`${recentFailures} recent release failure${recentFailures === 1 ? '' : 's'}`); }
  score = Math.min(100, score);
  return { score, tier: score >= 65 ? 'high' : score >= 35 ? 'moderate' : 'low', drivers };
}

const populate = [{ path: 'service', select: 'name status repoUrl techStack' }, { path: 'proposedBy', select: 'name role' }, { path: 'reviewer', select: 'name role' }, { path: 'events.actor', select: 'name role' }];
const view = (query) => query.populate(populate);

router.get('/', asyncHandler(async (req, res) => {
  const query = z.object({ status: z.enum(['draft', 'in_review', 'approved', 'changes_requested']).optional(), environment: z.enum(['dev', 'staging', 'production']).optional(), risk: z.enum(['low', 'moderate', 'high']).optional(), service: z.string().regex(/^[a-f\d]{24}$/i).optional(), id: z.string().regex(/^[a-f\d]{24}$/i).optional(), q: z.string().trim().max(100).optional(), limit: z.coerce.number().int().min(1).max(100).default(50) }).parse(req.query);
  const filter = Object.fromEntries(Object.entries(query).filter(([key, value]) => ['status', 'service', 'environment'].includes(key) && value));
  if (query.risk) filter['risk.tier'] = query.risk;
  if (query.id) filter._id = query.id;
  if (query.q) filter.title = { $regex: query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const data = await view(ChangeRequest.find(filter).sort({ plannedFor: 1, updatedAt: -1 }).limit(query.limit)).lean();
  res.json({ success: true, data });
}));

router.post('/', asyncHandler(async (req, res) => {
  const input = fields.parse(req.body);
  const service = await Service.findById(input.service).lean();
  if (!service || service.status !== 'active') return res.status(service ? 409 : 404).json({ success: false, error: { code: service ? 'CONFLICT' : 'NOT_FOUND', message: service ? 'Choose an active service.' : 'Service not found.' } });
  const risk = await calculateRisk(input, service);
  const data = await ChangeRequest.create({ ...input, risk, proposedBy: req.user._id, events: [{ type: 'proposed', actor: req.user._id, message: 'Change proposal created.' }] });
  res.status(201).json({ success: true, data: await view(ChangeRequest.findById(data._id)).lean() });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Invalid change ID.' } });
  const data = await view(ChangeRequest.findById(req.params.id)).lean();
  if (!data) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Change proposal not found.' } });
  res.json({ success: true, data });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const input = fields.partial().parse(req.body);
  if (!Object.keys(input).length) return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Provide at least one field.' } });
  const change = await ChangeRequest.findById(req.params.id);
  if (!change) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Change proposal not found.' } });
  if (String(change.proposedBy) !== String(req.user._id)) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only the proposal author can edit this change.' } });
  if (!['draft', 'changes_requested'].includes(change.status)) return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'Only draft or changes-requested proposals can be edited.' } });
  const merged = { ...change.toObject(), ...input, controls: input.controls || change.controls };
  const service = await Service.findById(merged.service).lean();
  if (!service || service.status !== 'active') return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Choose an active service.' } });
  change.set(input);
  change.risk = await calculateRisk(merged, service);
  change.events.push({ type: 'edited', actor: req.user._id, message: 'Proposal details updated.' });
  await change.save();
  res.json({ success: true, data: await view(ChangeRequest.findById(change._id)).lean() });
}));

router.post('/:id/submit', asyncHandler(async (req, res) => {
  const change = await ChangeRequest.findById(req.params.id);
  if (!change) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Change proposal not found.' } });
  if (String(change.proposedBy) !== String(req.user._id)) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only the proposal author can submit this change.' } });
  if (!['draft', 'changes_requested'].includes(change.status)) return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'This change is not ready for submission.' } });
  const missing = Object.entries(change.controls).filter(([key, value]) => key !== '_id' && !value).map(([key]) => key);
  if (missing.length) return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Confirm all three release controls before submitting for review.', details: missing } });
  change.status = 'in_review';
  change.reviewer = null;
  change.reviewNote = '';
  change.events.push({ type: 'submitted', actor: req.user._id, message: 'Submitted for independent review.' });
  await change.save();
  res.json({ success: true, data: await view(ChangeRequest.findById(change._id)).lean() });
}));

router.post('/:id/decision', requireRole('admin'), asyncHandler(async (req, res) => {
  const input = z.object({ decision: z.enum(['approve', 'request_changes']), note: z.string().trim().min(12).max(600) }).strict().parse(req.body);
  const change = await ChangeRequest.findById(req.params.id);
  if (!change) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Change proposal not found.' } });
  if (change.status !== 'in_review') return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'Only proposals in review can receive a decision.' } });
  if (String(change.proposedBy) === String(req.user._id)) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Authors cannot approve their own change.' } });
  change.status = input.decision === 'approve' ? 'approved' : 'changes_requested';
  change.reviewer = req.user._id;
  change.reviewNote = input.note;
  change.events.push({ type: input.decision === 'approve' ? 'approved' : 'changes_requested', actor: req.user._id, message: input.note });
  await change.save();
  res.json({ success: true, data: await view(ChangeRequest.findById(change._id)).lean() });
}));

export default router;
