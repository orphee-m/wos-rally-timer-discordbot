import { describe, expect, it } from 'vitest';
import { buildRallyPlan } from '../../src/domain/buildRallyPlan.js';
import { parseRallySetup } from '../../src/domain/parseRallySetup.js';

describe('buildRallyPlan', () => {
  it('normalizes launches against the earliest required launch anchor', () => {
    const parsed = parseRallySetup('@Vader, @Yoda, @Luke', '02:15, 02:00, 01:50', '1, 3, 2');
    const plan = buildRallyPlan(parsed);

    expect(plan.anchorSeconds).toBe(135);
    expect(plan.rallies).toEqual([
      expect.objectContaining({ leader: '@Vader', launchOffsetSeconds: -135, launchAtSecondsFromStart: 0, landingOffsetSeconds: 0 }),
      expect.objectContaining({ leader: '@Luke', launchOffsetSeconds: -109, launchAtSecondsFromStart: 26, landingOffsetSeconds: 1 }),
      expect.objectContaining({ leader: '@Yoda', launchOffsetSeconds: -118, launchAtSecondsFromStart: 17, landingOffsetSeconds: 2 }),
    ]);
  });

  it('preserves one-second landing gaps by hit order', () => {
    const parsed = parseRallySetup('@A, @B, @C', '01:30, 01:20, 01:10', '1, 2, 3');
    const plan = buildRallyPlan(parsed);

    const landings = plan.rallies.map((rally) => rally.landingOffsetSeconds);
    expect(landings).toEqual([0, 1, 2]);
  });
});
