import { NoSubscriberBehavior, StreamType, VoiceConnectionStatus, createAudioPlayer, createAudioResource, entersState, joinVoiceChannel, type AudioPlayer, type VoiceConnection } from '@discordjs/voice';
import type { Guild, SendableChannels, VoiceBasedChannel } from 'discord.js';
import type { RallyPlan } from '../domain/rallyTypes.js';
import { CountdownRunner } from '../runtime/countdownRunner.js';
import { GuildSessionStore } from '../sessions/guildSessionStore.js';
import { AudioMixer } from './audioMixer.js';
import { CountdownClipLibrary } from './countdownClipLibrary.js';
import { ContinuousPcmStream } from './continuousPcmStream.js';

type StopReason = 'completed' | 'cancelled' | 'reset';

interface ActiveVoiceSession {
  connection: VoiceConnection;
  notifyChannel?: SendableChannels;
  player: AudioPlayer;
  runner: CountdownRunner;
  stream: ContinuousPcmStream;
}

interface StopOptions {
  reason: StopReason;
  resetSession?: boolean;
  skipNotify?: boolean;
}

function getStopMessage(reason: StopReason): string {
  if (reason === 'completed') {
    return 'Rally master clock completed. Voice playback stopped and the session is ready for another /rally-start.';
  }

  if (reason === 'reset') {
    return 'Rally session reset. Voice playback stopped and the stored setup was cleared.';
  }

  return 'Rally master clock stopped. Voice playback ended and the current setup remains available.';
}

export class VoiceManager {
  private readonly activeSessions = new Map<string, ActiveVoiceSession>();
  private readonly countdownClipLibrary = new CountdownClipLibrary();

  constructor(private readonly sessions: GuildSessionStore) {}

  async start(guild: Guild, channel: VoiceBasedChannel, plan: RallyPlan, notifyChannel?: SendableChannels): Promise<void> {
    if (this.activeSessions.has(guild.id)) {
      throw new Error('Voice session already active for this guild.');
    }

    await this.countdownClipLibrary.preload();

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

    const runner = new CountdownRunner(plan, mixer, this.countdownClipLibrary, () => {
      void this.stop(guild.id, { reason: 'completed' });
    });

    connection.subscribe(player);
    player.play(resource);
    runner.start();

    this.sessions.start(guild.id, channel.id);
    this.activeSessions.set(guild.id, { connection, notifyChannel, player, runner, stream });
  }

  async stop(guildId: string, options: StopOptions): Promise<void> {
    const active = this.activeSessions.get(guildId);
    if (active) {
      active.runner.stop();
      active.player.stop(true);
      active.stream.shutdown();
      active.connection.destroy();
      this.activeSessions.delete(guildId);
    }

    if (options.resetSession) {
      this.sessions.reset(guildId);
    } else {
      this.sessions.stop(guildId);
    }

    if (!options.skipNotify && active?.notifyChannel) {
      await active.notifyChannel.send(getStopMessage(options.reason));
    }
  }

  isRunning(guildId: string): boolean {
    return this.activeSessions.has(guildId);
  }
}
