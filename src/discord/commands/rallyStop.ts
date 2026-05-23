import type { ChatInputCommandInteraction } from 'discord.js';
import { GuildSessionStore } from '../../sessions/guildSessionStore.js';
import { VoiceManager } from '../../voice/voiceManager.js';

export async function handleRallyStop(
  interaction: ChatInputCommandInteraction,
  sessions: GuildSessionStore,
  voiceManager: VoiceManager,
): Promise<void> {
  const guildId = interaction.guildId!;
  const reset = interaction.options.getBoolean('reset') ?? false;
  const session = sessions.get(guildId);
  const isRunning = voiceManager.isRunning(guildId);

  if (!isRunning && !session.plan) {
    await interaction.reply({ content: 'There is no active or configured rally session to stop.', ephemeral: true });
    return;
  }

  if (isRunning) {
    await voiceManager.stop(guildId, {
      reason: reset ? 'reset' : 'cancelled',
      resetSession: reset,
      skipNotify: true,
    });
  } else if (reset) {
    sessions.reset(guildId);
  } else {
    sessions.stop(guildId);
  }

  if (reset) {
    await interaction.reply('Rally session reset. Voice playback stopped and the stored setup was cleared.');
    return;
  }

  await interaction.reply(
    isRunning
      ? 'Rally master clock stopped. Voice playback ended and the current setup remains available.'
      : 'No master clock was running. The current setup remains available for /rally-start.',
  );
}
