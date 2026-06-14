import {
  DEFAULT_ANCHOR_OVERHEAD_SECONDS,
  DEFAULT_SECONDS_DIFF,
  DEFAULT_SOUND_PROFILE,
} from './rallyTypes.js';
import type { ParsedRallySetup, RallyInput, SoundProfile } from './rallyTypes.js';

const TIME_PATTERN = /^(\d{2}):(\d{2})$/;

function parseLeaderList(leaders: string): string[] {
  return leaders
    .split(',')
    .map((leader) => leader.trim())
    .filter(Boolean);
}

function parseTime(value: string): number {
  const trimmed = value.trim();
  const match = TIME_PATTERN.exec(trimmed);

  if (!match) {
    throw new Error(`Invalid time \"${trimmed}\". Expected MM:SS.`);
  }

  const minutes = Number(match[1]);
  const seconds = Number(match[2]);

  if (seconds >= 60) {
    throw new Error(`Invalid time \"${trimmed}\". Seconds must be below 60.`);
  }

  return minutes * 60 + seconds;
}

function parseTimes(times: string): number[] {
  return times
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .map(parseTime);
}

function parseOrder(order: string): number[] {
  return order
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => {
      const parsed = Number(value);

      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`Invalid order value \"${value}\". Expected positive integers.`);
      }

      return parsed;
    });
}

function validateLengths(leaders: string[], times: number[], order: number[]): void {
  if (leaders.length === 0) {
    throw new Error('At least one leader is required.');
  }

  if (leaders.length !== times.length || leaders.length !== order.length) {
    throw new Error('leaders, times, and order must contain the same number of values.');
  }
}

function validateOrder(order: number[]): void {
  const expected = new Set<number>(Array.from({ length: order.length }, (_, index) => index + 1));

  for (const value of order) {
    if (!expected.delete(value)) {
      throw new Error('order must be a unique sequence from 1 to the number of rallies.');
    }
  }

  if (expected.size > 0) {
    throw new Error('order must be a unique sequence from 1 to the number of rallies.');
  }
}

function validateAnchorOverhead(anchorOverheadSeconds: number): void {
  if (!Number.isInteger(anchorOverheadSeconds) || anchorOverheadSeconds < 0) {
    throw new Error('anchor overhead must be a whole number of seconds greater than or equal to 0.');
  }
}

function validateSecondsDiff(secondsDiff: number): void {
  if (!Number.isInteger(secondsDiff) || secondsDiff < 0) {
    throw new Error('seconds diff must be a whole number of seconds greater than or equal to 0.');
  }
}

export function parseRallySetup(
  leadersInput: string,
  timesInput: string,
  orderInput: string,
  options?: {
    anchorOverheadSeconds?: number;
    secondsDiff?: number;
    soundProfile?: SoundProfile;
  },
): ParsedRallySetup {
  const leaders = parseLeaderList(leadersInput);
  const times = parseTimes(timesInput);
  const order = parseOrder(orderInput);
  const anchorOverheadSeconds = options?.anchorOverheadSeconds ?? DEFAULT_ANCHOR_OVERHEAD_SECONDS;
  const secondsDiff = options?.secondsDiff ?? DEFAULT_SECONDS_DIFF;
  const soundProfile = options?.soundProfile ?? DEFAULT_SOUND_PROFILE;

  validateLengths(leaders, times, order);
  validateOrder(order);
  validateAnchorOverhead(anchorOverheadSeconds);
  validateSecondsDiff(secondsDiff);

  const rallies: RallyInput[] = leaders.map((leader, index) => ({
    leader,
    marchSeconds: times[index],
    hitOrder: order[index],
  }));

  return {
    rallies,
    anchorOverheadSeconds,
    secondsDiff,
    soundProfile,
  };
}
