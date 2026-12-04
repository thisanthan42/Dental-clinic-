import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Prisma CLI migrations use Neon's direct (unpooled) connection string.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? '',
  },
});
