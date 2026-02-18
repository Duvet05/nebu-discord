import { ChatInputCommandInteraction, PermissionResolvable } from 'discord.js';

export interface BotCommand {
  name: string;
  cooldownSeconds?: number;
  requiredPermissions?: PermissionResolvable[];
  handler: (interaction: ChatInputCommandInteraction) => Promise<void>;
}

const commands = new Map<string, BotCommand>();

export function registerCommand(command: BotCommand) {
  commands.set(command.name, command);
}

export function getCommand(name: string): BotCommand | undefined {
  return commands.get(name);
}

export function getAllCommands(): BotCommand[] {
  return [...commands.values()];
}
