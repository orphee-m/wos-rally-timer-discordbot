export interface RallyInput {
  leader: string;
  marchSeconds: number;
  hitOrder: number;
}

export interface ParsedRallySetup {
  rallies: RallyInput[];
}

export interface ResolvedRally {
  leader: string;
  marchSeconds: number;
  hitOrder: number;
  landingOffsetSeconds: number;
  launchOffsetSeconds: number;
  launchAtSecondsFromStart: number;
  slotIndex: number;
}

export interface RallyPlan {
  anchorSeconds: number;
  totalDurationSeconds: number;
  rallies: ResolvedRally[];
}

export type SessionStatus = 'idle' | 'configured' | 'running';
