import type { ParsedRallySetup, RallyPlan, ResolvedRally } from './rallyTypes.js';

export function buildRallyPlan(input: ParsedRallySetup): RallyPlan {
  const resolved = input.rallies.map<ResolvedRally>((rally) => {
    const landingOffsetSeconds = rally.hitOrder - 1;
    const launchOffsetSeconds = landingOffsetSeconds - rally.marchSeconds;

    return {
      leader: rally.leader,
      marchSeconds: rally.marchSeconds,
      hitOrder: rally.hitOrder,
      landingOffsetSeconds,
      launchOffsetSeconds,
      launchAtSecondsFromStart: 0,
      slotIndex: landingOffsetSeconds,
    };
  });

  const minimumLaunchOffset = Math.min(...resolved.map((rally) => rally.launchOffsetSeconds));
  const anchorSeconds = Math.abs(minimumLaunchOffset) + input.anchorOverheadSeconds;

  const rallies = resolved
    .map((rally) => ({
      ...rally,
      launchAtSecondsFromStart: rally.launchOffsetSeconds + anchorSeconds,
    }))
    .sort((left, right) => left.hitOrder - right.hitOrder);

  const totalDurationSeconds = Math.max(...rallies.map((rally) => rally.launchAtSecondsFromStart)) + 1;

  return {
    anchorSeconds,
    anchorOverheadSeconds: input.anchorOverheadSeconds,
    soundProfile: input.soundProfile,
    totalDurationSeconds,
    rallies,
  };
}
