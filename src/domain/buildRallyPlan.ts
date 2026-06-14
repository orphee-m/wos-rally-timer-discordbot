import type { ParsedRallySetup, RallyPlan, ResolvedRally } from './rallyTypes.js';

function roundUpToNearestFive(value: number): number {
  return Math.ceil(value / 5) * 5;
}

export function buildRallyPlan(input: ParsedRallySetup): RallyPlan {
  const resolved = input.rallies.map<ResolvedRally>((rally) => {
    const landingOffsetSeconds = (rally.hitOrder - 1) * input.secondsDiff;
    const launchOffsetSeconds = landingOffsetSeconds - rally.marchSeconds;

    return {
      leader: rally.leader,
      marchSeconds: rally.marchSeconds,
      hitOrder: rally.hitOrder,
      landingOffsetSeconds,
      launchOffsetSeconds,
      launchAtSecondsFromStart: 0,
      openAtCount: 0,
      slotIndex: landingOffsetSeconds,
    };
  });

  const minimumLaunchOffset = Math.min(...resolved.map((rally) => rally.launchOffsetSeconds));
  const latestLaunchOffset = Math.max(...resolved.map((rally) => rally.launchOffsetSeconds));
  const anchorSeconds = Math.abs(minimumLaunchOffset) + input.anchorOverheadSeconds;

  const rallies = resolved
    .map((rally) => ({
      ...rally,
      launchAtSecondsFromStart: rally.launchOffsetSeconds + anchorSeconds,
      openAtCount: latestLaunchOffset - rally.launchOffsetSeconds,
    }))
    .sort((left, right) => left.hitOrder - right.hitOrder);

  const rawCountdownStartCount = Math.max(...rallies.map((rally) => rally.openAtCount));
  const spokenCountdownStartCount = Math.max(10, roundUpToNearestFive(rawCountdownStartCount));
  const spokenCountdownClipStart = Math.min(40, spokenCountdownStartCount);

  const totalDurationSeconds = Math.max(...rallies.map((rally) => rally.launchAtSecondsFromStart)) + 1;

  return {
    anchorSeconds,
    anchorOverheadSeconds: input.anchorOverheadSeconds,
    rawCountdownStartCount,
    spokenCountdownStartCount,
    spokenCountdownClipStart,
    soundProfile: input.soundProfile,
    totalDurationSeconds,
    rallies,
  };
}
