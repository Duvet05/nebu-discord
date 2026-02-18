import Fastify, { type FastifyRequest, type FastifyReply } from 'fastify';
import type { Client } from 'discord.js';
import { config } from './config.js';
import { getActiveConnectionCount } from './voice/manager.js';
import { createLogger } from './logger.js';

const log = createLogger('health');
const startedAt = Date.now();

let fastify: ReturnType<typeof Fastify> | null = null;

export async function startHealthServer(client: Client) {
  fastify = Fastify({ logger: false });

  fastify.get('/health', async () => ({
    status: 'ok',
    uptime: Math.floor((Date.now() - startedAt) / 1000),
    discord: {
      connected: client.isReady(),
      ping: client.ws.ping,
      guilds: client.guilds.cache.size,
    },
    voice: {
      activeConnections: getActiveConnectionCount(),
    },
    timestamp: new Date().toISOString(),
  }));

  fastify.get('/ready', async (_req: FastifyRequest, reply: FastifyReply) => {
    if (client.isReady()) {
      return { status: 'ready' };
    }
    return reply.code(503).send({ status: 'not_ready' });
  });

  await fastify.listen({ port: config.HEALTH_PORT, host: '0.0.0.0' });
  log.info({ port: config.HEALTH_PORT }, 'Health server started');
}

export async function stopHealthServer() {
  if (fastify) {
    await fastify.close();
    log.info('Health server stopped');
  }
}
