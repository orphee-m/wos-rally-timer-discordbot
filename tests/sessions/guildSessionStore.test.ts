import { describe, expect, it } from 'vitest';
import { buildRallyPlan } from '../../src/domain/buildRallyPlan.js';
import { parseRallySetup } from '../../src/domain/parseRallySetup.js';
import { GuildSessionStore } from '../../src/sessions/guildSessionStore.js';

describe('GuildSessionStore', () => {
  it('tracks configured and running sessions', () => {
    const store = new GuildSessionStore();
    const plan = buildRallyPlan(parseRallySetup('@Vader', '02:15', '1'));

    const configured = store.configure('guild-1', plan);
    expect(configured.status).toBe('configured');

    const running = store.start('guild-1', 'voice-1');
    expect(running.status).toBe('running');
    expect(running.voiceChannelId).toBe('voice-1');

    const stopped = store.stop('guild-1');
    expect(stopped.status).toBe('configured');
    expect(stopped.voiceChannelId).toBeUndefined();
  });

  it('rejects starting without a configured plan', () => {
    const store = new GuildSessionStore();
    expect(() => store.start('guild-2', 'voice-2')).toThrow(/no rally session configured/i);
  });

  it('clears the stored setup on reset', () => {
    const store = new GuildSessionStore();
    const plan = buildRallyPlan(parseRallySetup('@Vader', '02:15', '1'));

    store.configure('guild-3', plan);
    const reset = store.reset('guild-3');

    expect(reset.status).toBe('idle');
    expect(reset.plan).toBeUndefined();
    expect(store.get('guild-3').plan).toBeUndefined();
  });
});