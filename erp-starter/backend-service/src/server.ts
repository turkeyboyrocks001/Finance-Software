import Fastify from 'fastify';
import rateLimit from '@fastify/rate-limit';
import authPlugin from './plugins/auth.js';
import { registerRoutes } from './modules/routes.js';

export async function buildServer() {
  const app = Fastify({ logger: true });
  await app.register(rateLimit, { max: 200, timeWindow: '1 minute' });
  await app.register(authPlugin);
  await registerRoutes(app);

  app.get('/health', async () => ({ status: 'ok' }));
  return app;
}
