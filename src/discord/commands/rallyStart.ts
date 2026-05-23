import type { ChatInputCommandInteraction, GuildMember } from 'discord.js';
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
    await voiceManager.start(interaction.guild!, voiceChannel, session.plan, notifyChannel);
    await interaction.editReply(
      `Master clock started in ${voiceChannel.toString()}. Earliest launch anchor: T-${session.plan.anchorSeconds}s (includes ${session.plan.anchorOverheadSeconds}s overhead). Sound profile: ${session.plan.soundProfile}.`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to start the rally master clock.';
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(message);
      return;
    }

    await interaction.reply({ content: message, ephemeral: true });
  }
}
