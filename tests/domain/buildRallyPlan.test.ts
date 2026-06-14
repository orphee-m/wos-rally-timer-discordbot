import { describe, expect, it } from 'vitest';
import { buildRallyPlan } from '../../src/domain/buildRallyPlan.js';
import { parseRallySetup } from '../../src/domain/parseRallySetup.js';

describe('buildRallyPlan', () => {
  it('normalizes launches against the earliest required launch anchor', () => {
    const parsed = parseRallySetup('@Vader, @Yoda, @Luke', '02:15, 02:00, 01:50', '1, 3, 2');
    const plan = buildRallyPlan(parsed);

    expect(plan.anchorSeconds).toBe(145);
    expect(plan.anchorOverheadSeconds).toBe(10);
    expect(plan.rawCountdownStartCount).toBe(26);
    expect(plan.spokenCountdownStartCount).toBe(30);
    expect(plan.spokenCountdownClipStart).toBe(30);
    expect(plan.soundProfile).toBe('pulse');
    expect(plan.rallies).toEqual([
      expect.objectContaining({ leader: '@Vader', launchOffsetSeconds: -135, launchAtSecondsFromStart: 10, landingOffsetSeconds: 0, openAtCount: 26 }),
      expect.objectContaining({ leader: '@Luke', launchOffsetSeconds: -109, launchAtSecondsFromStart: 36, landingOffsetSeconds: 1, openAtCount: 0 }),
      expect.objectContaining({ leader: '@Yoda', launchOffsetSeconds: -118, launchAtSecondsFromStart: 27, landingOffsetSeconds: 2, openAtCount: 9 }),
    ]);
  });

  it('applies a custom anchor overhead without changing landing order', () => {
    const parsed = parseRallySetup('@A, @B', '01:30, 01:10', '1, 2', {
      anchorOverheadSeconds: 5,
      soundProfile: 'bell',
    });
    const plan = buildRallyPlan(parsed);

    expect(plan.anchorSeconds).toBe(95);
    expect(plan.soundProfile).toBe('bell');
    expect(plan.rawCountdownStartCount).toBe(21);
    expect(plan.spokenCountdownStartCount).toBe(25);
    expect(plan.spokenCountdownClipStart).toBe(25);
    expect(plan.rallies.map((rally) => rally.landingOffsetSeconds)).toEqual([0, 1]);
    expect(plan.rallies.map((rally) => rally.launchAtSecondsFromStart)).toEqual([5, 26]);
    expect(plan.rallies.map((rally) => rally.openAtCount)).toEqual([21, 0]);
  });

  it('preserves one-second landing gaps by hit order', () => {
    const parsed = parseRallySetup('@A, @B, @C', '01:30, 01:20, 01:10', '1, 2, 3');
    const plan = buildRallyPlan(parsed);

    const landings = plan.rallies.map((rally) => rally.landingOffsetSeconds);
    expect(landings).toEqual([0, 1, 2]);
  });

  it('supports same-second impacts when seconds diff is 0', () => {
    const parsed = parseRallySetup('PlayerA, PlayerB', '00:33, 00:35', '1, 2', {
      secondsDiff: 0,
    });
    const plan = buildRallyPlan(parsed);

    expect(plan.rallies.map((rally) => rally.landingOffsetSeconds)).toEqual([0, 0]);
    expect(plan.rallies.map((rally) => ({ leader: rally.leader, openAtCount: rally.openAtCount }))).toEqual([
      { leader: 'PlayerA', openAtCount: 0 },
      { leader: 'PlayerB', openAtCount: 2 },
    ]);
    expect(plan.rawCountdownStartCount).toBe(2);
    expect(plan.spokenCountdownStartCount).toBe(10);
  });

  it('uses a minimum spoken countdown start of 10 when the real spread is smaller', () => {
    const parsed = parseRallySetup('PlayerA, PlayerB', '00:33, 00:35', '1, 2');
    const plan = buildRallyPlan(parsed);

    expect(plan.rallies.map((rally) => ({ leader: rally.leader, openAtCount: rally.openAtCount }))).toEqual([
      { leader: 'PlayerA', openAtCount: 0 },
      { leader: 'PlayerB', openAtCount: 1 },
    ]);
    expect(plan.rawCountdownStartCount).toBe(1);
    expect(plan.spokenCountdownStartCount).toBe(10);
    expect(plan.spokenCountdownClipStart).toBe(10);
  });

  it('caps the spoken countdown clip at 40 while keeping the real text counts', () => {
    const parsed = parseRallySetup('@A, @B', '03:00, 02:00', '1, 2');
    const plan = buildRallyPlan(parsed);

    expect(plan.rallies.map((rally) => rally.openAtCount)).toEqual([61, 0]);
    expect(plan.rawCountdownStartCount).toBe(61);
    expect(plan.spokenCountdownStartCount).toBe(65);
    expect(plan.spokenCountdownClipStart).toBe(40);
  });
});
