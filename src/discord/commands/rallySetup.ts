import { EmbedBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { buildRallyPlan } from '../../domain/buildRallyPlan.js';
import { parseRallySetup } from '../../domain/parseRallySetup.js';
import { DEFAULT_SECONDS_DIFF } from '../../domain/rallyTypes.js';
import { GuildSessionStore } from '../../sessions/guildSessionStore.js';
import { formatDuration, formatLaunchInstructions } from '../formatters.js';

export async function handleRallySetup(
  interaction: ChatInputCommandInteraction,
  sessions: GuildSessionStore,
): Promise<void> {
  const leaders = interaction.options.getString('leaders', true);
  const times = interaction.options.getString('times', true);
  const order = interaction.options.getString('order', true);
  const secondsDiff = interaction.options.getInteger('seconds-diff') ?? DEFAULT_SECONDS_DIFF;

  try {
    const parsed = parseRallySetup(leaders, times, order, { secondsDiff });
    const plan = buildRallyPlan(parsed);

    sessions.configure(interaction.guildId!, plan);

    const lines = plan.rallies.map((rally) => {
      return `💥 Hit #${rally.hitOrder} (T+${rally.landingOffsetSeconds}s): ${rally.leader}  [In-game March: ${formatDuration(rally.marchSeconds)}]`;
    });

    const embed = new EmbedBuilder()
      .setColor(0x2ecc71)
      .setTitle('RALLY SEQUENCE INITIALIZED & VERIFIED')
      .setDescription([
        formatLaunchInstructions(plan),
        '',
        `Hit spacing: ${secondsDiff}s`,
        '',
        'Launch counts will be posted again when you use /rally-start.',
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
