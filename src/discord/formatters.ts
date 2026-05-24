import type { RallyPlan } from '../domain/rallyTypes.js';

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}m ${remainingSeconds.toString().padStart(2, '0')}s`;
}

export function getCountdownSummary(
  rawCountdownStartCount: number,
  spokenCountdownStartCount: number,
  spokenCountdownClipStart: number,
): string[] {
  const lines = [`Real launch count range: ${rawCountdownStartCount} to 0.`];

  if (spokenCountdownClipStart !== spokenCountdownStartCount) {
    lines.push(`Voice countdown will use ${spokenCountdownClipStart} to 0.`);
    return lines;
  }

  if (spokenCountdownStartCount !== rawCountdownStartCount) {
    lines.push(`Voice countdown will use ${spokenCountdownStartCount} to 0.`);
  }

  return lines;
}

export function formatLaunchInstructions(plan: RallyPlan): string {
  const launchLines = plan.rallies.map((rally) => `${rally.leader}: open at count ${rally.openAtCount}`);

  return [
    'Rally launch counts:',
    ...launchLines,
    '',
    ...getCountdownSummary(
      plan.rawCountdownStartCount,
      plan.spokenCountdownStartCount,
      plan.spokenCountdownClipStart,
    ),
  ].join('\n');
}
