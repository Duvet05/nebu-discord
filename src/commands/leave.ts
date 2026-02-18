import { ChatInputCommandInteraction } from 'discord.js';
import { leaveChannel } from '../voice/manager.js';
import { registerCommand } from './registry.js';
import { createLogger } from '../logger.js';

const log = createLogger('cmd:leave');

registerCommand({
  name: 'leave',
  cooldownSeconds: 3,
  handler: async (interaction: ChatInputCommandInteraction) => {
    const left = leaveChannel(interaction.guildId!);

    if (left) {
      log.info({ guild: interaction.guildId }, 'Left voice channel');
      await interaction.reply('Desconectado del canal de voz.');
    } else {
      await interaction.reply({ content: 'No estoy en ningún canal de voz.', ephemeral: true });
    }
  },
});
