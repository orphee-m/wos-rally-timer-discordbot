import { describe, expect, it } from 'vitest';
import { parseRallySetup } from '../../src/domain/parseRallySetup.js';

describe('parseRallySetup', () => {
  it('parses comma-separated rally setup values', () => {
    const parsed = parseRallySetup('@Vader, @Yoda, @Luke', '02:15, 02:00, 01:50', '1, 3, 2');

    expect(parsed.rallies).toEqual([
      { leader: '@Vader', marchSeconds: 135, hitOrder: 1 },
      { leader: '@Yoda', marchSeconds: 120, hitOrder: 3 },
      { leader: '@Luke', marchSeconds: 110, hitOrder: 2 },
    ]);
    expect(parsed.anchorOverheadSeconds).toBe(10);
    expect(parsed.secondsDiff).toBe(1);
    expect(parsed.soundProfile).toBe('pulse');
  });

  it('accepts optional anchor overhead, seconds diff, and sound profile values', () => {
    const parsed = parseRallySetup('@Vader', '02:15', '1', {
      anchorOverheadSeconds: 18,
      secondsDiff: 0,
      soundProfile: 'alarm',
    });

    expect(parsed.anchorOverheadSeconds).toBe(18);
    expect(parsed.secondsDiff).toBe(0);
    expect(parsed.soundProfile).toBe('alarm');
  });

  it('rejects mismatched lengths', () => {
    expect(() => parseRallySetup('@Vader, @Yoda', '02:15', '1, 2')).toThrow(/same number/i);
  });

  it('rejects invalid time values', () => {
    expect(() => parseRallySetup('@Vader', '2:15', '1')).toThrow(/expected mm:ss/i);
    expect(() => parseRallySetup('@Vader', '02:99', '1')).toThrow(/seconds must be below 60/i);
  });

  it('rejects duplicate or incomplete order sequences', () => {
    expect(() => parseRallySetup('@Vader, @Yoda', '02:15, 02:00', '1, 1')).toThrow(/unique sequence/i);
    expect(() => parseRallySetup('@Vader, @Yoda', '02:15, 02:00', '1, 3')).toThrow(/unique sequence/i);
  });

  it('rejects negative anchor overhead values', () => {
    expect(() => parseRallySetup('@Vader', '02:15', '1', { anchorOverheadSeconds: -1 })).toThrow(/anchor overhead/i);
  });

  it('rejects negative seconds diff values', () => {
    expect(() => parseRallySetup('@Vader', '02:15', '1', { secondsDiff: -1 })).toThrow(/seconds diff/i);
  });
});
