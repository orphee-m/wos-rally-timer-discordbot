import { performance } from 'node:perf_hooks';
import type { RallyPlan } from '../domain/rallyTypes.js';
import { AudioMixer } from '../voice/audioMixer.js';
import { CountdownClipLibrary } from '../voice/countdownClipLibrary.js';

interface ScheduledCue {
  timeSeconds: number;
  samples: Int16Array;
  key: string;
}

export class CountdownRunner {
  private readonly cues: ScheduledCue[];
  private readonly completeAfterSeconds: number;
  private readonly startTime = performance.now();
  private readonly fired = new Set<string>();
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly plan: RallyPlan,
    private readonly mixer: AudioMixer,
    countdownClipLibrary: CountdownClipLibrary,
    private readonly onComplete: () => void,
  ) {
    const countdownClip = countdownClipLibrary.getClip(plan.spokenCountdownClipStart);

    this.cues = [
      {
        timeSeconds: 0,
        samples: countdownClip.samples,
        key: `countdown:${plan.spokenCountdownClipStart}`,
      },
    ];
    this.completeAfterSeconds = countdownClip.durationSeconds;
  }

  start(): void {
    this.timer = setInterval(() => {
      const elapsedSeconds = (performance.now() - this.startTime) / 1000;

      for (const cue of this.cues) {
        if (!this.fired.has(cue.key) && cue.timeSeconds <= elapsedSeconds) {
          this.mixer.scheduleTone(Math.max(cue.timeSeconds, this.mixer.getRenderedSeconds()), cue.samples);
          this.fired.add(cue.key);
        }
      }

      const isComplete = this.fired.size === this.cues.length && elapsedSeconds >= this.completeAfterSeconds + 0.25;
      if (isComplete) {
        this.stop();
        this.onComplete();
      }
    }, 25);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }
}
