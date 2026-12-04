import type { NextFunction, Request, Response } from 'express';
import { verifyManagerFromRequest } from '../lib/auth.js';

export interface AuthenticatedManager {
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      manager?: AuthenticatedManager;
    }
  }
}

/**
 * Express middleware that requires a valid manager JWT cookie.
 */
export function requireManagerAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  try {
    const payload = verifyManagerFromRequest(req);
    if (!payload) {
      res.status(401).json({
        authenticated: false,
        error: 'Manager authentication required.',
      });
      return;
    }

    req.manager = { email: payload.email };
    next();
  } catch (err) {
    next(err);
  }
}
