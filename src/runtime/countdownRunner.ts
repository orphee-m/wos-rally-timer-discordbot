import { performance } from 'node:perf_hooks';
import {
  LAUNCH_TONE_AMPLITUDE,
  LAUNCH_TONE_DURATION_MS,
  PREP_TONE_AMPLITUDE,
  PREP_TICK_DURATION_MS,
  PREP_TICK_FREQUENCY,
  SLOT_FREQUENCIES,
} from '../config/audio.js';
import type { RallyPlan } from '../domain/rallyTypes.js';
import { AudioMixer } from '../voice/audioMixer.js';
import { ToneGenerator } from '../voice/toneGenerator.js';

interface ScheduledCue {
  timeSeconds: number;
  tone: Int16Array;
  key: string;
}

export class CountdownRunner {
  private readonly cues: ScheduledCue[];
  private readonly startTime = performance.now();
  private readonly fired = new Set<string>();
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly plan: RallyPlan,
    private readonly mixer: AudioMixer,
    toneGenerator: ToneGenerator,
    private readonly onComplete: () => void,
  ) {
    const prepTone = toneGenerator.createTone(
      PREP_TICK_FREQUENCY,
      PREP_TICK_DURATION_MS,
      PREP_TONE_AMPLITUDE,
      plan.soundProfile,
    );

    this.cues = plan.rallies.flatMap((rally) => {
      const launchFrequency = SLOT_FREQUENCIES[rally.slotIndex] ?? SLOT_FREQUENCIES[SLOT_FREQUENCIES.length - 1];
      const launchTone = toneGenerator.createTone(
        launchFrequency,
        LAUNCH_TONE_DURATION_MS,
        LAUNCH_TONE_AMPLITUDE,
        plan.soundProfile,
      );
      const events: ScheduledCue[] = [
        {
          timeSeconds: rally.launchAtSecondsFromStart,
          tone: launchTone,
          key: `${rally.hitOrder}:launch`,
        },
      ];

      for (const secondsBefore of [3, 2, 1]) {
        const prepTimeSeconds = rally.launchAtSecondsFromStart - secondsBefore;

        if (prepTimeSeconds >= 0) {
          events.push({
            timeSeconds: prepTimeSeconds,
            tone: prepTone,
            key: `${rally.hitOrder}:prep:${secondsBefore}`,
          });
        }
      }

      return events;
    }).sort((left, right) => left.timeSeconds - right.timeSeconds);
  }

  start(): void {
    this.timer = setInterval(() => {
      const elapsedSeconds = (performance.now() - this.startTime) / 1000;

      for (const cue of this.cues) {
        if (!this.fired.has(cue.key) && cue.timeSeconds <= elapsedSeconds) {
          this.mixer.scheduleTone(Math.max(cue.timeSeconds, this.mixer.getRenderedSeconds()), cue.tone);
          this.fired.add(cue.key);
        }
      }

      const isComplete = this.fired.size === this.cues.length && elapsedSeconds >= this.plan.totalDurationSeconds + 1;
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
