import { ChatInputCommandInteraction, GuildMember } from 'discord.js';
import { joinChannel, isConnected } from '../voice/manager.js';
import { registerCommand } from './registry.js';
import { createLogger } from '../logger.js';

const log = createLogger('cmd:join');

registerCommand({
  name: 'join',
  cooldownSeconds: 5,
  handler: async (interaction: ChatInputCommandInteraction) => {
    const member = interaction.member as GuildMember;
    const channel = member.voice.channel;

    if (!channel) {
      await interaction.reply({ content: 'Primero entra a un canal de voz.', ephemeral: true });
      return;
    }

    if (isConnected(interaction.guildId!)) {
      await interaction.reply({ content: 'Ya estoy en un canal de voz.', ephemeral: true });
      return;
    }

    await interaction.deferReply();

    try {
      await joinChannel(channel);
      log.info({ guild: interaction.guildId, channel: channel.id }, 'Joined voice channel');
      await interaction.editReply(`Conectado a **${channel.name}**. Escuchando...`);
    } catch (error) {
      log.error({ err: error, guild: interaction.guildId }, 'Failed to join voice channel');
      await interaction.editReply(`Error al conectar: ${(error as Error).message}`);
    }
  },
});
