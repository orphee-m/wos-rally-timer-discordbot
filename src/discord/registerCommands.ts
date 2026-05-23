import { REST, Routes, SlashCommandBuilder } from 'discord.js';
import type { Env } from '../config/env.js';
import {
  DEFAULT_ANCHOR_OVERHEAD_SECONDS,
  SOUND_PROFILES,
} from '../domain/rallyTypes.js';

export function buildCommands() {
  return [
    new SlashCommandBuilder()
      .setName('rally-setup')
      .setDescription('Configure the rally landing sequence and march times.')
      .addStringOption((option) => option.setName('leaders').setDescription('Comma-separated leaders').setRequired(true))
      .addStringOption((option) => option.setName('times').setDescription('Comma-separated MM:SS march times').setRequired(true))
      .addStringOption((option) => option.setName('order').setDescription('Comma-separated impact order sequence').setRequired(true))
      .addIntegerOption((option) => option
        .setName('anchor-overhead')
        .setDescription(`Extra seconds added before the earliest required launch. Default: ${DEFAULT_ANCHOR_OVERHEAD_SECONDS}.`)
        .setMinValue(0)
        .setMaxValue(120))
      .addStringOption((option) => option
        .setName('sound-profile')
        .setDescription('Select the cue style used for prep ticks and launch calls.')
        .addChoices(...SOUND_PROFILES.map((profile) => ({
          name: profile.charAt(0).toUpperCase() + profile.slice(1),
          value: profile,
        })))),
    new SlashCommandBuilder()
      .setName('rally-start')
      .setDescription('Join your voice channel and start the rally master clock.'),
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
