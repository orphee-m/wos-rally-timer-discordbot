import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SAMPLE_RATE } from '../../src/config/audio.js';
import { CountdownClipLibrary } from '../../src/voice/countdownClipLibrary.js';

function createPcmWave(samples: Int16Array, sampleRate: number, channelCount: number): Buffer {
  const bitsPerSample = 16;
  const dataLength = samples.length * 2;
  const byteRate = sampleRate * channelCount * bitsPerSample / 8;
  const blockAlign = channelCount * bitsPerSample / 8;
  const buffer = Buffer.alloc(44 + dataLength);

  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(36 + dataLength, 4);
  buffer.write('WAVE', 8, 'ascii');
  buffer.write('fmt ', 12, 'ascii');
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(channelCount, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36, 'ascii');
  buffer.writeUInt32LE(dataLength, 40);

  for (let index = 0; index < samples.length; index += 1) {
    buffer.writeInt16LE(samples[index], 44 + index * 2);
  }

  return buffer;
}

function createThirtyCountdownSource(sampleRate: number): Buffer {
  const durationSeconds = 31;
  const frameCount = durationSeconds * sampleRate;
  const samples = new Int16Array(frameCount);

  for (let frame = 0; frame < frameCount; frame += 1) {
    const second = Math.floor(frame / sampleRate);
    samples[frame] = (second + 1) * 100;
  }

  return createPcmWave(samples, sampleRate, 1);
}

const originalCwd = process.cwd();

afterEach(async () => {
  process.chdir(originalCwd);
});

describe('CountdownClipLibrary', () => {
  it('resamples a fallback 30-to-0 clip and derives shorter clips from it', async () => {
    const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'countdown-library-'));

    try {
      const countdownDirectory = path.join(tempRoot, 'assets', 'countdowns');
      await mkdir(countdownDirectory, { recursive: true });
      await writeFile(path.join(countdownDirectory, 'mol-30-to-0.wav'), createThirtyCountdownSource(44_100));

      process.chdir(tempRoot);

      const library = new CountdownClipLibrary();
      await library.preload();

      const fullClip = library.getClip(30);
      const derivedClip = library.getClip(25);

      expect(fullClip.durationSeconds).toBeCloseTo(31, 4);
      expect(fullClip.samples.length).toBe(31 * SAMPLE_RATE * 2);
      expect(derivedClip.durationSeconds).toBeCloseTo(26, 4);
      expect(derivedClip.samples.length).toBe(26 * SAMPLE_RATE * 2);
      expect(derivedClip.samples[0]).toBe(600);
      expect(derivedClip.samples[1]).toBe(600);
      expect(() => library.getClip(35)).toThrow('Missing bundled countdown clip for 35 to 0.');
    } finally {
      process.chdir(originalCwd);
      await rm(tempRoot, { recursive: true, force: true });
    }
  });
});