import { Router } from 'express';
import { z } from 'zod';
import { getAuthConfig } from '../config/env.js';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  signManagerToken,
  verifyManagerCredentials,
  verifyManagerFromRequest,
} from '../lib/auth.js';

const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const authRouter = Router();

authRouter.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid login payload.',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { email, password } = parsed.data;
    const authenticatedEmail = await verifyManagerCredentials(email, password);

    if (!authenticatedEmail) {
      res.status(401).json({
        authenticated: false,
        error: 'Invalid email or password.',
      });
      return;
    }

    const { isProduction } = getAuthConfig();
    const token = signManagerToken(authenticatedEmail);

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(isProduction));
    res.status(200).json({
      authenticated: true,
      email: authenticatedEmail,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  const isProduction = process.env.NODE_ENV === 'production';
  const { maxAge: _maxAge, ...clearOptions } = getAuthCookieOptions(isProduction);

  res.clearCookie(AUTH_COOKIE_NAME, clearOptions);
  res.status(200).json({
    authenticated: false,
  });
});

authRouter.get('/me', (req, res, next) => {
  try {
    const payload = verifyManagerFromRequest(req);
    if (!payload) {
      res.status(401).json({
        authenticated: false,
        error: 'Not authenticated.',
      });
      return;
    }

    res.status(200).json({
      authenticated: true,
      email: payload.email,
    });
  } catch (err) {
    next(err);
  }
});
