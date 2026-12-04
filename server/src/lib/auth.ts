import bcrypt from 'bcryptjs';
import type { CookieOptions, Request } from 'express';
import jwt from 'jsonwebtoken';
import { getAuthConfig } from '../config/env.js';

export const AUTH_COOKIE_NAME = 'manager_token';
const TOKEN_TTL_SECONDS = 60 * 60 * 24; // 24 hours

export interface ManagerTokenPayload {
  sub: string;
  email: string;
  role: 'manager';
}

let cachedPlaintextSource: string | null = null;
let cachedPasswordHash: string | null = null;

// Precomputed dummy hash used to keep login verification constant-time on unknown emails.
const DUMMY_BCRYPT_HASH = bcrypt.hashSync('invalid-password-placeholder', 10);

function isBcryptHash(value: string): boolean {
  return /^\$2[aby]\$\d{2}\$/.test(value);
}

async function getConfiguredPasswordHash(configuredPassword: string): Promise<string> {
  if (isBcryptHash(configuredPassword)) {
    return configuredPassword;
  }
  if (cachedPlaintextSource !== configuredPassword || !cachedPasswordHash) {
    cachedPlaintextSource = configuredPassword;
    cachedPasswordHash = await bcrypt.hash(configuredPassword, 10);
  }
  return cachedPasswordHash;
}

/**
 * Verifies manager email and password using constant-time bcrypt comparison.
 */
export async function verifyManagerCredentials(
  email: string,
  password: string
): Promise<string | null> {
  const { managerEmail, managerPassword } = getAuthConfig();
  const targetHash = await getConfiguredPasswordHash(managerPassword);

  const emailMatches = email.trim().toLowerCase() === managerEmail.toLowerCase();
  const passwordMatches = await bcrypt.compare(
    password,
    emailMatches ? targetHash : DUMMY_BCRYPT_HASH
  );

  if (!emailMatches || !passwordMatches) {
    return null;
  }

  return managerEmail;
}

/**
 * Signs an authenticated manager JWT.
 */
export function signManagerToken(email: string): string {
  const { jwtSecret } = getAuthConfig();
  const payload: ManagerTokenPayload = {
    sub: email,
    email,
    role: 'manager',
  };

  return jwt.sign(payload, jwtSecret, {
    expiresIn: TOKEN_TTL_SECONDS,
  });
}

/**
 * Returns cookie options for setting or clearing the httpOnly manager JWT cookie.
 */
export function getAuthCookieOptions(isProduction: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: TOKEN_TTL_SECONDS * 1000,
  };
}

/**
 * Extracts and verifies the manager JWT from the request cookie.
 */
export function verifyManagerFromRequest(req: Request): ManagerTokenPayload | null {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof token !== 'string' || !token) {
    return null;
  }

  const { jwtSecret } = getAuthConfig();

  try {
    const decoded = jwt.verify(token, jwtSecret);
    if (
      typeof decoded === 'object' &&
      decoded !== null &&
      decoded.role === 'manager' &&
      typeof decoded.email === 'string' &&
      typeof decoded.sub === 'string'
    ) {
      return {
        sub: decoded.sub,
        email: decoded.email,
        role: 'manager',
      };
    }
    return null;
  } catch {
    return null;
  }
}
