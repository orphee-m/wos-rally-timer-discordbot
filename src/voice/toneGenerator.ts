import {
  CHANNEL_COUNT,
  DEFAULT_TONE_AMPLITUDE,
  SAMPLE_RATE,
} from '../config/audio.js';

function applyFade(sampleIndex: number, sampleCount: number): number {
  const fadeSamples = Math.min(240, Math.floor(sampleCount / 6));

  if (sampleIndex < fadeSamples) {
    return sampleIndex / Math.max(fadeSamples, 1);
  }

  if (sampleIndex >= sampleCount - fadeSamples) {
    return (sampleCount - sampleIndex) / Math.max(fadeSamples, 1);
  }

  return 1;
}

export class ToneGenerator {
  private readonly cache = new Map<string, Int16Array>();

  createTone(frequency: number, durationMs: number, amplitude = DEFAULT_TONE_AMPLITUDE): Int16Array {
    const key = `${frequency}:${durationMs}:${amplitude}`;
    const existing = this.cache.get(key);

    if (existing) {
      return existing;
    }

    const monoSamples = Math.max(1, Math.round(SAMPLE_RATE * durationMs / 1000));
    const stereoSamples = new Int16Array(monoSamples * CHANNEL_COUNT);

    for (let index = 0; index < monoSamples; index += 1) {
      const time = index / SAMPLE_RATE;
      const envelope = applyFade(index, monoSamples);
      const value = Math.sin(2 * Math.PI * frequency * time) * amplitude * envelope;
      const sample = Math.max(-1, Math.min(1, value));
      const int16 = Math.round(sample * 32767);
      const base = index * CHANNEL_COUNT;

      stereoSamples[base] = int16;
      stereoSamples[base + 1] = int16;
    }

    this.cache.set(key, stereoSamples);
    return stereoSamples;
  }
}
