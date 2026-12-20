import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
const credentials = z.object({ email: z.string().email().max(254), password: z.string().min(8).max(128) }).strict();
const issue = (user) => ({ success: true, data: { token: jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '1d' }), user: { id: user.id, name: user.name, email: user.email, role: user.role } } });
router.post('/register', asyncHandler(async (req, res) => {
  const body = credentials.extend({ name: z.string().trim().min(2).max(50) }).parse(req.body);
  const email = body.email.toLowerCase();
  if (await User.exists({ email })) return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'An account with this email already exists.' } });
  const user = await User.create({ name: body.name, email, passwordHash: await bcrypt.hash(body.password, 12) });
  res.status(201).json(issue(user));
}));
router.post('/login', asyncHandler(async (req, res) => {
  const body = credentials.parse(req.body);
  const user = await User.findOne({ email: body.email.toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Email or password is incorrect.' } });
  res.json(issue(user));
}));
router.get('/me', requireAuth, (req, res) => res.json({ success: true, data: { user: req.user } }));
export default router;
