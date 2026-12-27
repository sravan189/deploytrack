import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import incidentRoutes from './routes/incidents.js';
import authRoutes from './routes/auth.js';
import serviceRoutes from './routes/services.js';
import deploymentRoutes from './routes/deployments.js';
import dashboardRoutes from './routes/dashboard.js';
import searchRoutes from './routes/search.js';
import changeRoutes from './routes/changes.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') ?? 'http://localhost:5173' }));
app.use(compression());
app.use(express.json({ limit: '20kb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/auth', authRoutes);
app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({ success: connected, data: { status: connected ? 'ok' : 'unavailable', database: connected ? 'connected' : 'disconnected', service: 'deploytrack-api', time: new Date().toISOString() } });
});
app.use('/api/services', requireAuth, serviceRoutes);
app.use('/api/deployments', requireAuth, deploymentRoutes);
app.use('/api/incidents', requireAuth, incidentRoutes);
app.use('/api/dashboard', requireAuth, dashboardRoutes);
app.use('/api/search', requireAuth, searchRoutes);
app.use('/api/changes', requireAuth, changeRoutes);
if (process.env.NODE_ENV === 'production') {
  const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}
app.use(notFound);
app.use(errorHandler);
export default app;
