import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';
import type { FastifyRequest } from 'fastify';
import type { Role } from '../core/types.js';

declare module 'fastify' {
  interface FastifyInstance {
    authorize: (roles: Role[]) => (request: FastifyRequest) => Promise<void>;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { userId: string; role: Role; email: string };
    user: { userId: string; role: Role; email: string };
  }
}

export default fp(async (app) => {
  await app.register(jwt, {
    secret: process.env.JWT_SECRET ?? 'local-dev-secret-change-me'
  });

  app.decorate('authorize', (roles: Role[]) => async (request: FastifyRequest) => {
    await request.jwtVerify();
    if (!roles.includes(request.user.role)) {
      throw app.httpErrors.forbidden('Insufficient role');
    }
  });
});
