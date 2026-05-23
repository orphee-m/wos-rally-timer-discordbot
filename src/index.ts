import { Client, GatewayIntentBits } from 'discord.js';
import { readEnv } from './config/env.js';
import { routeInteraction } from './discord/interactionRouter.js';
import { registerCommands } from './discord/registerCommands.js';
import { GuildSessionStore } from './sessions/guildSessionStore.js';
import { VoiceManager } from './voice/voiceManager.js';

async function main(): Promise<void> {
  const env = readEnv();
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
  });
  const sessions = new GuildSessionStore();
  const voiceManager = new VoiceManager(sessions);

  client.once('ready', async () => {
    const tag = client.user?.tag ?? 'unknown-user';
    console.log(`Logged in as ${tag}`);
    await registerCommands(env);
    console.log('Slash commands registered.');
  });

  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) {
      return;
    }

    await routeInteraction(interaction, sessions, voiceManager);
  });

  await client.login(env.DISCORD_TOKEN);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
