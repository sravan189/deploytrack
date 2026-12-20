import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function requireAuth(req, res, next) {
  try {
    const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Sign in to continue.' } });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).select('name email role').lean();
    if (!user) return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Session is no longer valid.' } });
    req.user = user;
    next();
  } catch { res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Session expired. Sign in again.' } }); }
}

export const requireRole = (...roles) => (req, res, next) => roles.includes(req.user?.role)
  ? next() : res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You do not have permission for this action.' } });
