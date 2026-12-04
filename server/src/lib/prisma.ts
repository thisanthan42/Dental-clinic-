import 'dotenv/config';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '../generated/prisma/client.js';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

/**
 * Creates a PrismaClient backed by Neon's serverless pooled driver adapter.
 */
export function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL is not set. Configure your Neon pooled connection string in /server/.env.'
    );
  }

  const adapter = new PrismaNeon({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
  });

  return new PrismaClient({ adapter });
}

/**
 * Returns the shared PrismaClient singleton reused across all requests.
 */
export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}
