import {
  CHANNEL_COUNT,
  DEFAULT_TONE_AMPLITUDE,
  SAMPLE_RATE,
} from '../config/audio.js';
import type { SoundProfile } from '../domain/rallyTypes.js';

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

function clampSample(value: number): number {
  return Math.max(-1, Math.min(1, value));
}

function createPulseWave(time: number, frequency: number): number {
  const gate = 0.45 + ((Math.sin(2 * Math.PI * 8 * time) + 1) / 2) * 0.55;
  const base = Math.sin(2 * Math.PI * frequency * time);
  const harmonic = Math.sin(2 * Math.PI * frequency * 2 * time) * 0.25;
  return (base + harmonic) * gate;
}

function createAlarmWave(time: number, frequency: number): number {
  const sweep = 1 + 0.02 * Math.sin(2 * Math.PI * 4 * time);
  const primary = Math.sin(2 * Math.PI * frequency * sweep * time);
  const upper = Math.sin(2 * Math.PI * frequency * 1.5 * time) * 0.22;
  const tremolo = 0.8 + 0.2 * Math.sin(2 * Math.PI * 5 * time);
  return (primary + upper) * tremolo;
}

function createBellWave(time: number, frequency: number, durationMs: number): number {
  const decay = Math.exp(-3.4 * time / Math.max(durationMs / 1000, 0.001));
  const primary = Math.sin(2 * Math.PI * frequency * time);
  const second = Math.sin(2 * Math.PI * frequency * 2.42 * time) * 0.32;
  const third = Math.sin(2 * Math.PI * frequency * 3.76 * time) * 0.16;
  return (primary + second + third) * decay;
}

function createProfileWave(profile: SoundProfile, time: number, frequency: number, durationMs: number): number {
  switch (profile) {
    case 'alarm':
      return createAlarmWave(time, frequency);
    case 'bell':
      return createBellWave(time, frequency, durationMs);
    case 'pulse':
    default:
      return createPulseWave(time, frequency);
  }
}

export class ToneGenerator {
  private readonly cache = new Map<string, Int16Array>();

  createTone(
    frequency: number,
    durationMs: number,
    amplitude = DEFAULT_TONE_AMPLITUDE,
    profile: SoundProfile = 'pulse',
  ): Int16Array {
    const key = `${profile}:${frequency}:${durationMs}:${amplitude}`;
    const existing = this.cache.get(key);

    if (existing) {
      return existing;
    }

    const monoSamples = Math.max(1, Math.round(SAMPLE_RATE * durationMs / 1000));
    const stereoSamples = new Int16Array(monoSamples * CHANNEL_COUNT);

    for (let index = 0; index < monoSamples; index += 1) {
      const time = index / SAMPLE_RATE;
      const envelope = applyFade(index, monoSamples);
      const value = createProfileWave(profile, time, frequency, durationMs) * amplitude * envelope;
      const sample = clampSample(value);
      const int16 = Math.round(sample * 32767);
      const base = index * CHANNEL_COUNT;

      stereoSamples[base] = int16;
      stereoSamples[base + 1] = int16;
    }

    this.cache.set(key, stereoSamples);
    return stereoSamples;
  }
}
