import type { ChatInputCommandInteraction, GuildMember } from 'discord.js';
import { GuildSessionStore } from '../../sessions/guildSessionStore.js';
import { VoiceManager } from '../../voice/voiceManager.js';

function getCountdownSummary(rawCountdownStartCount: number, spokenCountdownStartCount: number, spokenCountdownClipStart: number): string[] {
  const lines = [`Real launch count range: ${rawCountdownStartCount} to 0.`];

  if (spokenCountdownClipStart !== spokenCountdownStartCount) {
    lines.push(`Voice countdown will use ${spokenCountdownClipStart} to 0.`);
    return lines;
  }

  if (spokenCountdownStartCount !== rawCountdownStartCount) {
    lines.push(`Voice countdown will use ${spokenCountdownStartCount} to 0.`);
  }

  return lines;
}

function formatLaunchInstructions(plan: NonNullable<ReturnType<GuildSessionStore['get']>['plan']>): string {
  const launchLines = plan.rallies.map((rally) => `${rally.leader}: open at count ${rally.openAtCount}`);

  return [
    'Rally launch counts:',
    ...launchLines,
    '',
    ...getCountdownSummary(
      plan.rawCountdownStartCount,
      plan.spokenCountdownStartCount,
      plan.spokenCountdownClipStart,
    ),
  ].join('\n');
}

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
