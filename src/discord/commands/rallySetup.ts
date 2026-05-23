import { EmbedBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { buildRallyPlan } from '../../domain/buildRallyPlan.js';
import { parseRallySetup } from '../../domain/parseRallySetup.js';
import { DEFAULT_ANCHOR_OVERHEAD_SECONDS, DEFAULT_SOUND_PROFILE } from '../../domain/rallyTypes.js';
import type { SoundProfile } from '../../domain/rallyTypes.js';
import { GuildSessionStore } from '../../sessions/guildSessionStore.js';
import { formatDuration } from '../formatters.js';

export async function handleRallySetup(
  interaction: ChatInputCommandInteraction,
  sessions: GuildSessionStore,
): Promise<void> {
  const leaders = interaction.options.getString('leaders', true);
  const times = interaction.options.getString('times', true);
  const order = interaction.options.getString('order', true);
  const anchorOverheadSeconds = interaction.options.getInteger('anchor-overhead') ?? DEFAULT_ANCHOR_OVERHEAD_SECONDS;
  const soundProfile = (interaction.options.getString('sound-profile') ?? DEFAULT_SOUND_PROFILE) as SoundProfile;

  try {
    const parsed = parseRallySetup(leaders, times, order, {
      anchorOverheadSeconds,
      soundProfile,
    });
    const plan = buildRallyPlan(parsed);

    sessions.configure(interaction.guildId!, plan);

    const lines = plan.rallies.map((rally) => {
      return `💥 Hit #${rally.hitOrder} (T+${rally.landingOffsetSeconds}s): ${rally.leader}  [In-game March: ${formatDuration(rally.marchSeconds)}]`;
    });

    const embed = new EmbedBuilder()
      .setColor(0x2ecc71)
      .setTitle('RALLY SEQUENCE INITIALIZED & VERIFIED')
      .setDescription([
        `Anchor overhead: ${plan.anchorOverheadSeconds}s`,
        `Sound profile: ${plan.soundProfile}`,
        `Earliest launch anchor: T-${plan.anchorSeconds}s`,
        '',
        'Target Impact Order Structure:',
        ...lines,
        '',
        'War Council Coordinator: Join Voice Channel and type /rally-start',
      ].join('\n'));

    await interaction.reply({ embeds: [embed] });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to parse rally setup.';
    await interaction.reply({ content: message, ephemeral: true });
  }
}
