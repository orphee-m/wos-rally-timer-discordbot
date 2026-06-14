export interface RallyInput {
  leader: string;
  marchSeconds: number;
  hitOrder: number;
}

export const SOUND_PROFILES = ['pulse', 'alarm', 'bell'] as const;
export type SoundProfile = typeof SOUND_PROFILES[number];
export const DEFAULT_ANCHOR_OVERHEAD_SECONDS = 10;
export const DEFAULT_SECONDS_DIFF = 1;
export const DEFAULT_SOUND_PROFILE: SoundProfile = 'pulse';

export interface ParsedRallySetup {
  rallies: RallyInput[];
  anchorOverheadSeconds: number;
  secondsDiff: number;
  soundProfile: SoundProfile;
}

export interface ResolvedRally {
  leader: string;
  marchSeconds: number;
  hitOrder: number;
  landingOffsetSeconds: number;
  launchOffsetSeconds: number;
  launchAtSecondsFromStart: number;
  openAtCount: number;
  slotIndex: number;
}

export interface RallyPlan {
  anchorSeconds: number;
  anchorOverheadSeconds: number;
  rawCountdownStartCount: number;
  spokenCountdownStartCount: number;
  spokenCountdownClipStart: number;
  soundProfile: SoundProfile;
  totalDurationSeconds: number;
  rallies: ResolvedRally[];
}

export type SessionStatus = 'idle' | 'configured' | 'running';
