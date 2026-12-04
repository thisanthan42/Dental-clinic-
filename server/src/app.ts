import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getServerConfig } from './config/env.js';
import { adminDashboardRouter } from './routes/adminDashboard.js';
import { adminQuestionsRouter } from './routes/adminQuestions.js';
import { authRouter } from './routes/auth.js';
import { publicFeedbackRouter } from './routes/publicFeedback.js';

/**
 * Builds and configures the Express application.
 */
export function createApp() {
  const app = express();
  const { clientOrigin } = getServerConfig();

  app.set('trust proxy', 1);
  app.use(
    cors({
      origin: clientOrigin,
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminDashboardRouter);
  app.use('/api/admin/questions', adminQuestionsRouter);
  app.use('/api', publicFeedbackRouter);

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message =
      err instanceof Error ? err.message : 'An unexpected server error occurred.';
    console.error('[server error]', err);
    res.status(500).json({ error: message });
  });

  return app;
}
