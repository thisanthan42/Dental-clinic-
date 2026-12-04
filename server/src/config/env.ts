import 'dotenv/config';

export interface AuthConfig {
  managerEmail: string;
  managerPassword: string;
  jwtSecret: string;
  isProduction: boolean;
}

/**
 * Reads runtime server configuration from environment variables.
 */
export function getServerConfig() {
  const port = Number(process.env.PORT || 4000);
  const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    port: Number.isFinite(port) && port > 0 ? port : 4000,
    clientOrigin,
    isProduction,
  };
}

/**
 * Reads and validates manager authentication configuration from environment variables.
 */
export function getAuthConfig(): AuthConfig {
  const managerEmail = process.env.MANAGER_EMAIL?.trim();
  const managerPassword = process.env.MANAGER_PASSWORD;
  const jwtSecret = process.env.JWT_SECRET;

  if (!managerEmail || !managerPassword || !jwtSecret) {
    throw new Error(
      'Missing manager auth environment variables. Ensure MANAGER_EMAIL, MANAGER_PASSWORD, and JWT_SECRET are set in /server/.env.'
    );
  }

  return {
    managerEmail,
    managerPassword,
    jwtSecret,
    isProduction: process.env.NODE_ENV === 'production',
  };
}
