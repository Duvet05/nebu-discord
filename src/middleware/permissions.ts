import { ChatInputCommandInteraction, GuildMember, PermissionsBitField } from 'discord.js';
import type { BotCommand } from '../commands/registry.js';
import { createLogger } from '../logger.js';

const log = createLogger('permissions');

export async function checkPermissions(
  interaction: ChatInputCommandInteraction,
  command: BotCommand,
): Promise<boolean> {
  if (!command.requiredPermissions?.length) return true;

  const member = interaction.member as GuildMember;
  const permissions = member.permissions as PermissionsBitField;

  const missing = command.requiredPermissions.filter(
    (perm) => !permissions.has(perm),
  );

  if (missing.length > 0) {
    log.warn({
      userId: interaction.user.id,
      command: command.name,
      missing,
    }, 'Permission denied');

    await interaction.reply({
      content: `No tienes permisos suficientes para usar este comando.`,
      ephemeral: true,
    });
    return false;
  }

  return true;
}
