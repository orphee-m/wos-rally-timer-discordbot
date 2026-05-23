import { REST, Routes, SlashCommandBuilder } from 'discord.js';
import type { Env } from '../config/env.js';

export function buildCommands() {
  return [
    new SlashCommandBuilder()
      .setName('rally-setup')
      .setDescription('Configure the rally landing sequence and march times.')
      .addStringOption((option) => option.setName('leaders').setDescription('Comma-separated leaders').setRequired(true))
      .addStringOption((option) => option.setName('times').setDescription('Comma-separated MM:SS march times').setRequired(true))
      .addStringOption((option) => option.setName('order').setDescription('Comma-separated impact order sequence').setRequired(true)),
    new SlashCommandBuilder()
      .setName('rally-start')
      .setDescription('Join your voice channel and start the rally master clock.'),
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
