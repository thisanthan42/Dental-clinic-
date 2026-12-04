import 'dotenv/config';
import { createApp } from './app.js';
import { getServerConfig } from './config/env.js';
import { getPrisma } from './lib/prisma.js';

const { port } = getServerConfig();
const app = createApp();

app.listen(port, () => {
  console.log(`Dental Clinic API server listening on http://localhost:${port}`);
  // Warm up the pooled Neon connection on startup so initial requests are fast.
  if (process.env.DATABASE_URL) {
    void getPrisma()
      .$connect()
      .catch((err) => {
        console.warn('[prisma warmup warning]', err instanceof Error ? err.message : err);
      });
  }
});
