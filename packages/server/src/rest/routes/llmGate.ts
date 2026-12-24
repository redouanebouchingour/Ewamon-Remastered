/**
 * `GET /npc/llm/gate`: may this player call the NPC model now? The client talks to the model directly (llama.cpp behind
 * Caddy, `/npc/llm/v1/chat/completions`) and the game server never does, so Caddy asks here first with the caller's
 * headers (`forward_auth`, infra/server/Caddyfile): 204 for a signed-in player inside their rate (`LIMITS.llm`), 401 or
 * 429 otherwise, which Caddy hands back instead of running the model. Not in protocol's route table: no client calls it.
 */
import type { FastifyInstance } from 'fastify';
import { HttpError, requireAuth } from '../http';
import type { RestDeps } from '../http';

export function registerLlmGate(app: FastifyInstance, deps: RestDeps): void {
  app.get('/npc/llm/gate', { onRequest: requireAuth(deps) }, async (req, reply) => {
    if (!(await deps.limiter.allow(req.user.sub, 'llm'))) throw new HttpError(429, 'rateLimited', { retryAfterS: 60 });
    return reply.status(204).send();
  });
}
