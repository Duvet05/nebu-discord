import { ChatInputCommandInteraction } from 'discord.js';
import type { BotCommand } from '../commands/registry.js';

const cooldowns = new Map<string, Map<string, number>>();

export async function checkCooldown(
  interaction: ChatInputCommandInteraction,
  command: BotCommand,
): Promise<boolean> {
  const cooldownSeconds = command.cooldownSeconds ?? 3;
  if (cooldownSeconds <= 0) return true;

  const userId = interaction.user.id;
  const key = command.name;

  if (!cooldowns.has(key)) {
    cooldowns.set(key, new Map());
  }

  const timestamps = cooldowns.get(key)!;
  const now = Date.now();
  const cooldownMs = cooldownSeconds * 1000;
  const lastUsed = timestamps.get(userId);

  if (lastUsed && now - lastUsed < cooldownMs) {
    const remaining = ((cooldownMs - (now - lastUsed)) / 1000).toFixed(1);
    await interaction.reply({
      content: `Espera ${remaining}s antes de usar \`/${key}\` de nuevo.`,
      ephemeral: true,
    });
    return false;
  }

  timestamps.set(userId, now);

  // Limpiar entries viejos cada 100 usos
  if (timestamps.size > 100) {
    for (const [uid, ts] of timestamps) {
      if (now - ts > cooldownMs) timestamps.delete(uid);
    }
  }

  return true;
}
