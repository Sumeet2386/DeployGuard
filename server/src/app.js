import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import githubRoutes from './routes/github.js';
import projectRoutes from './routes/projects.js';
import assessmentRoutes from './routes/assessments.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || origin === env.clientUrl || origin.endsWith('.vercel.app')) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/api/health', (_req, res) => {
    const states = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };
    res.json({
      success: true,
      service: 'deployguard-api',
      dbState: states[mongoose.connection.readyState] || 'unknown',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/github', githubRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/assessments', assessmentRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

