import { describe, expect, it } from 'vitest';
import { buildRallyPlan } from '../../src/domain/buildRallyPlan.js';
import { parseRallySetup } from '../../src/domain/parseRallySetup.js';

describe('buildRallyPlan', () => {
  it('normalizes launches against the earliest required launch anchor', () => {
    const parsed = parseRallySetup('@Vader, @Yoda, @Luke', '02:15, 02:00, 01:50', '1, 3, 2');
    const plan = buildRallyPlan(parsed);

    expect(plan.anchorSeconds).toBe(145);
    expect(plan.anchorOverheadSeconds).toBe(10);
    expect(plan.soundProfile).toBe('pulse');
    expect(plan.rallies).toEqual([
      expect.objectContaining({ leader: '@Vader', launchOffsetSeconds: -135, launchAtSecondsFromStart: 10, landingOffsetSeconds: 0 }),
      expect.objectContaining({ leader: '@Luke', launchOffsetSeconds: -109, launchAtSecondsFromStart: 36, landingOffsetSeconds: 1 }),
      expect.objectContaining({ leader: '@Yoda', launchOffsetSeconds: -118, launchAtSecondsFromStart: 27, landingOffsetSeconds: 2 }),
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
    expect(plan.rallies.map((rally) => rally.landingOffsetSeconds)).toEqual([0, 1]);
    expect(plan.rallies.map((rally) => rally.launchAtSecondsFromStart)).toEqual([5, 26]);
  });

  it('preserves one-second landing gaps by hit order', () => {
    const parsed = parseRallySetup('@A, @B, @C', '01:30, 01:20, 01:10', '1, 2, 3');
    const plan = buildRallyPlan(parsed);

    const landings = plan.rallies.map((rally) => rally.landingOffsetSeconds);
    expect(landings).toEqual([0, 1, 2]);
  });
});
