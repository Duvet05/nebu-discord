import type { Client } from 'discord.js';
import { leaveAllChannels } from './voice/manager.js';
import { stopHealthServer } from './health.js';
import { createLogger, logger } from './logger.js';

const log = createLogger('shutdown');
const FORCE_EXIT_TIMEOUT_MS = 10_000;

export function registerShutdownHandlers(client: Client) {
  let shuttingDown = false;

  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;

    log.info({ signal }, 'Shutdown signal received, cleaning up...');

    // Force exit if cleanup takes too long
    const forceExit = setTimeout(() => {
      log.error('Forced exit after timeout');
      process.exit(1);
    }, FORCE_EXIT_TIMEOUT_MS);
    forceExit.unref();

    try {
      leaveAllChannels();
      client.destroy();
      log.info('Discord client destroyed');

      await stopHealthServer();

      // Flush pino logs
      logger.flush();

      log.info('Shutdown complete');
      process.exit(0);
    } catch (error) {
      log.error({ err: error }, 'Error during shutdown');
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('uncaughtException', (error) => {
    log.fatal({ err: error }, 'Uncaught exception');
    shutdown('uncaughtException');
  });

  process.on('unhandledRejection', (reason) => {
    log.error({ err: reason }, 'Unhandled rejection');
  });
}
