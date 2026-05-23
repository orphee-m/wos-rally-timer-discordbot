import type { RallyPlan, SessionStatus } from '../domain/rallyTypes.js';

export interface GuildSession {
  guildId: string;
  status: SessionStatus;
  plan?: RallyPlan;
  voiceChannelId?: string;
}

export class GuildSessionStore {
  private readonly sessions = new Map<string, GuildSession>();

  get(guildId: string): GuildSession {
    const existing = this.sessions.get(guildId);
    if (existing) {
      return existing;
    }

    const created: GuildSession = { guildId, status: 'idle' };
    this.sessions.set(guildId, created);
    return created;
  }

  configure(guildId: string, plan: RallyPlan): GuildSession {
    const updated: GuildSession = {
      guildId,
      status: 'configured',
      plan,
    };

    this.sessions.set(guildId, updated);
    return updated;
  }

  start(guildId: string, voiceChannelId: string): GuildSession {
    const session = this.get(guildId);

    if (!session.plan) {
      throw new Error('No rally session configured for this guild.');
    }

    if (session.status === 'running') {
      throw new Error('A rally session is already running for this guild.');
    }

    const updated: GuildSession = {
      ...session,
      status: 'running',
      voiceChannelId,
    };

    this.sessions.set(guildId, updated);
    return updated;
  }

  stop(guildId: string): GuildSession {
    const session = this.get(guildId);
    const updated: GuildSession = {
      guildId,
      status: session.plan ? 'configured' : 'idle',
      plan: session.plan,
    };

    this.sessions.set(guildId, updated);
    return updated;
  }

  reset(guildId: string): GuildSession {
    const updated: GuildSession = {
      guildId,
      status: 'idle',
    };

    this.sessions.set(guildId, updated);
    return updated;
  }
}
