import type { ChatInputCommandInteraction, GuildMember } from 'discord.js';
import { formatLaunchInstructions, getCountdownSummary } from '../formatters.js';
import { GuildSessionStore } from '../../sessions/guildSessionStore.js';
import { VoiceManager } from '../../voice/voiceManager.js';

export async function handleRallyStart(
  interaction: ChatInputCommandInteraction,
  sessions: GuildSessionStore,
  voiceManager: VoiceManager,
): Promise<void> {
  const session = sessions.get(interaction.guildId!);

  if (!session.plan) {
    await interaction.reply({ content: 'Run /rally-setup before starting the master clock.', ephemeral: true });
    return;
  }

  const member = interaction.member as GuildMember | null;
  const voiceChannel = member?.voice.channel;

  if (!voiceChannel) {
    await interaction.reply({ content: 'Join a voice channel before using /rally-start.', ephemeral: true });
    return;
  }

  try {
    await interaction.deferReply();
    const notifyChannel = interaction.channel?.isSendable() ? interaction.channel : undefined;
    const launchInstructions = formatLaunchInstructions(session.plan);

    await voiceManager.start(interaction.guild!, voiceChannel, session.plan, notifyChannel);

    if (notifyChannel) {
      await notifyChannel.send(launchInstructions);
    }

    const summary = getCountdownSummary(
      session.plan.rawCountdownStartCount,
      session.plan.spokenCountdownStartCount,
      session.plan.spokenCountdownClipStart,
    ).join(' ');

    if (!notifyChannel) {
      await interaction.editReply(`Countdown started in ${voiceChannel.toString()}. ${summary}\n\n${launchInstructions}`);
      return;
    }

    await interaction.editReply(`Countdown started in ${voiceChannel.toString()}. ${summary}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to start the rally master clock.';
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(message);
      return;
    }

    await interaction.reply({ content: message, ephemeral: true });
  }
}
