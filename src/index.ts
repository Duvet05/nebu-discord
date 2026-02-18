import { config } from './config.js';
import { createLogger } from './logger.js';
import { Client, GatewayIntentBits, Events } from 'discord.js';
import { getCommand } from './commands/registry.js';
import { checkPermissions } from './middleware/permissions.js';
import { checkCooldown } from './middleware/cooldown.js';
import { startHealthServer } from './health.js';
import { registerShutdownHandlers } from './shutdown.js';

// Register all commands (side-effect imports)
import './commands/join.js';
import './commands/leave.js';
import './commands/status.js';

const log = createLogger('bot');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.once(Events.ClientReady, async (c) => {
  log.info({ tag: c.user.tag, guilds: c.guilds.cache.size }, 'Bot ready');

  try {
    await startHealthServer(client);
  } catch (error) {
    log.error({ err: error }, 'Failed to start health server');
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = getCommand(interaction.commandName);
  if (!command) {
    await interaction.reply({ content: 'Comando desconocido', ephemeral: true });
    return;
  }

  // Middleware chain
  if (!(await checkPermissions(interaction, command))) return;
  if (!(await checkCooldown(interaction, command))) return;

  try {
    await command.handler(interaction);
  } catch (error) {
    log.error({ err: error, command: command.name, user: interaction.user.id }, 'Command execution error');

    const reply = { content: 'Error interno al ejecutar el comando.', ephemeral: true };
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(reply).catch(() => {});
    } else {
      await interaction.reply(reply).catch(() => {});
    }
  }
});

registerShutdownHandlers(client);
client.login(config.DISCORD_TOKEN);
