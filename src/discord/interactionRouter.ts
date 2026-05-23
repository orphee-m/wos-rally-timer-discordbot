import type { ChatInputCommandInteraction } from 'discord.js';
import { GuildSessionStore } from '../sessions/guildSessionStore.js';
import { VoiceManager } from '../voice/voiceManager.js';
import { handleRallySetup } from './commands/rallySetup.js';
import { handleRallyStart } from './commands/rallyStart.js';

export async function routeInteraction(
  interaction: ChatInputCommandInteraction,
  sessions: GuildSessionStore,
  voiceManager: VoiceManager,
): Promise<void> {
  if (interaction.commandName === 'rally-setup') {
    await handleRallySetup(interaction, sessions);
    return;
  }

  if (interaction.commandName === 'rally-start') {
    await handleRallyStart(interaction, sessions, voiceManager);
  }
}
