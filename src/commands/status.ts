import { ChatInputCommandInteraction } from 'discord.js';
import { isConnected, getConnection, getActiveConnectionCount } from '../voice/manager.js';
import { registerCommand } from './registry.js';
import { config } from '../config.js';

const startedAt = Date.now();

registerCommand({
  name: 'status',
  cooldownSeconds: 5,
  handler: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const uptimeMs = Date.now() - startedAt;
    const uptimeMin = Math.floor(uptimeMs / 60000);
    const uptimeHrs = Math.floor(uptimeMin / 60);

    const fields = [
      { name: 'Uptime', value: uptimeHrs > 0 ? `${uptimeHrs}h ${uptimeMin % 60}m` : `${uptimeMin}m`, inline: true },
      { name: 'Voice Connections', value: `${getActiveConnectionCount()}`, inline: true },
      { name: 'Device ID', value: config.NEBU_DEVICE_ID, inline: true },
      { name: 'Health Endpoint', value: `http://localhost:${config.HEALTH_PORT}/health`, inline: false },
    ];

    if (isConnected(guildId)) {
      const connection = getConnection(guildId)!;
      const channelId = connection.joinConfig.channelId;
      fields.unshift({ name: 'Canal', value: `<#${channelId}>`, inline: true });
    }

    await interaction.reply({
      embeds: [{
        title: 'Nebu Bot — Status',
        color: isConnected(guildId) ? 0x22c55e : 0x6b7280,
        fields,
        footer: { text: `v1.0.0 | ${config.NODE_ENV}` },
        timestamp: new Date().toISOString(),
      }],
    });
  },
});
