import { config } from './config.js';
import { createLogger } from './logger.js';
import { REST, Routes, SlashCommandBuilder } from 'discord.js';

const log = createLogger('register');

const commands = [
  new SlashCommandBuilder()
    .setName('join')
    .setDescription('Nebu se une a tu canal de voz'),
  new SlashCommandBuilder()
    .setName('leave')
    .setDescription('Nebu sale del canal de voz'),
  new SlashCommandBuilder()
    .setName('status')
    .setDescription('Ver el estado actual de Nebu'),
].map(cmd => cmd.toJSON());

const rest = new REST().setToken(config.DISCORD_TOKEN);

(async () => {
  try {
    log.info({ count: commands.length }, 'Registering slash commands...');
    await rest.put(Routes.applicationCommands(config.DISCORD_CLIENT_ID), { body: commands });
    log.info('Slash commands registered successfully');
  } catch (error) {
    log.error({ err: error }, 'Failed to register commands');
    process.exit(1);
  }
})();
