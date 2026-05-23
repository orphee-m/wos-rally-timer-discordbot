import { NoSubscriberBehavior, StreamType, VoiceConnectionStatus, createAudioPlayer, createAudioResource, entersState, joinVoiceChannel, type AudioPlayer, type VoiceConnection } from '@discordjs/voice';
import type { Guild, VoiceBasedChannel } from 'discord.js';
import type { RallyPlan } from '../domain/rallyTypes.js';
import { CountdownRunner } from '../runtime/countdownRunner.js';
import { GuildSessionStore } from '../sessions/guildSessionStore.js';
import { AudioMixer } from './audioMixer.js';
import { ContinuousPcmStream } from './continuousPcmStream.js';
import { ToneGenerator } from './toneGenerator.js';

interface ActiveVoiceSession {
  connection: VoiceConnection;
  player: AudioPlayer;
  runner: CountdownRunner;
  stream: ContinuousPcmStream;
}

export class VoiceManager {
  private readonly activeSessions = new Map<string, ActiveVoiceSession>();
  private readonly toneGenerator = new ToneGenerator();

  constructor(private readonly sessions: GuildSessionStore) {}

  async start(guild: Guild, channel: VoiceBasedChannel, plan: RallyPlan): Promise<void> {
    if (this.activeSessions.has(guild.id)) {
      throw new Error('Voice session already active for this guild.');
    }

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: false,
      selfMute: false,
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 15_000);

    const player = createAudioPlayer({
      behaviors: {
        noSubscriber: NoSubscriberBehavior.Play,
      },
    });
    const mixer = new AudioMixer();
    const stream = new ContinuousPcmStream(mixer);
    const resource = createAudioResource(stream, {
      inputType: StreamType.Raw,
      inlineVolume: false,
    });

    const runner = new CountdownRunner(plan, mixer, this.toneGenerator, () => {
      this.stop(guild.id);
    });

    connection.subscribe(player);
    player.play(resource);
    runner.start();

    this.sessions.start(guild.id, channel.id);
    this.activeSessions.set(guild.id, { connection, player, runner, stream });
  }

  stop(guildId: string): void {
    const active = this.activeSessions.get(guildId);
    if (active) {
      active.runner.stop();
      active.player.stop(true);
      active.stream.shutdown();
      active.connection.destroy();
      this.activeSessions.delete(guildId);
    }

    this.sessions.stop(guildId);
  }
}
