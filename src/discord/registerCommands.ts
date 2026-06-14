import { REST, Routes, SlashCommandBuilder } from 'discord.js';
import type { Env } from '../config/env.js';
import { DEFAULT_SECONDS_DIFF } from '../domain/rallyTypes.js';

export function buildCommands() {
  return [
    new SlashCommandBuilder()
      .setName('rally-setup')
      .setDescription('Configure the rally landing sequence and march times.')
      .addStringOption((option) => option.setName('leaders').setDescription('Comma-separated leaders').setRequired(true))
      .addStringOption((option) => option.setName('times').setDescription('Comma-separated MM:SS march times').setRequired(true))
      .addStringOption((option) => option.setName('order').setDescription('Comma-separated impact order sequence').setRequired(true))
      .addIntegerOption((option) => option
        .setName('seconds-diff')
        .setDescription(`Seconds between each hit order. Default: ${DEFAULT_SECONDS_DIFF}. Use 0 for same-second impacts.`)
        .setMinValue(0)
        .setMaxValue(60)),
    new SlashCommandBuilder()
      .setName('rally-start')
      .setDescription('Join your voice channel, post launch counts, and start the spoken countdown.'),
    new SlashCommandBuilder()
      .setName('rally-stop')
      .setDescription('Stop the rally master clock and optionally clear the stored setup.')
      .addBooleanOption((option) => option.setName('reset').setDescription('Clear the current rally setup after stopping.')),
  ];
}

export async function registerCommands(env: Env): Promise<void> {
  const rest = new REST({ version: '10' }).setToken(env.DISCORD_TOKEN);
  const commands = buildCommands().map((command) => command.toJSON());

  if (env.DISCORD_GUILD_ID) {
    await rest.put(
      Routes.applicationGuildCommands(env.DISCORD_CLIENT_ID, env.DISCORD_GUILD_ID),
      { body: commands },
    );
    return;
  }

  await rest.put(Routes.applicationCommands(env.DISCORD_CLIENT_ID), { body: commands });
}
