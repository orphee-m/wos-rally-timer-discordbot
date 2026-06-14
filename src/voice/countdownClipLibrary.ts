import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { CHANNEL_COUNT, SAMPLE_RATE } from '../config/audio.js';

export const COUNTDOWN_CLIP_STARTS = [10, 15, 20, 25, 30, 35, 40] as const;

interface CountdownClip {
  samples: Int16Array;
  durationSeconds: number;
}

interface DecodedWave {
  samples: Int16Array;
  sampleRate: number;
  channelCount: number;
}

interface WaveFormat {
  audioFormat: number;
  channelCount: number;
  sampleRate: number;
  bitsPerSample: number;
}

function readWaveFormat(buffer: Buffer): { format: WaveFormat; dataOffset: number; dataSize: number } {
  if (buffer.length < 44 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Invalid countdown clip. Expected a RIFF/WAVE file.');
  }

  let format: WaveFormat | undefined;
  let dataOffset = -1;
  let dataSize = -1;
  let offset = 12;

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString('ascii', offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const chunkStart = offset + 8;

    if (chunkId === 'fmt ') {
      format = {
        audioFormat: buffer.readUInt16LE(chunkStart),
        channelCount: buffer.readUInt16LE(chunkStart + 2),
        sampleRate: buffer.readUInt32LE(chunkStart + 4),
        bitsPerSample: buffer.readUInt16LE(chunkStart + 14),
      };
    }

    if (chunkId === 'data') {
      dataOffset = chunkStart;
      dataSize = chunkSize;
    }

    offset = chunkStart + chunkSize + (chunkSize % 2);
  }

  if (!format || dataOffset < 0 || dataSize < 0) {
    throw new Error('Invalid countdown clip. Missing fmt or data chunk.');
  }

  return { format, dataOffset, dataSize };
}

function decodePcm16(buffer: Buffer): DecodedWave {
  const { format, dataOffset, dataSize } = readWaveFormat(buffer);

  if (format.audioFormat !== 1) {
    throw new Error('Countdown clips must use PCM encoding.');
  }

  if (format.bitsPerSample !== 16) {
    throw new Error('Countdown clips must use 16-bit PCM.');
  }

  const sampleCount = Math.floor(dataSize / 2);
  const samples = new Int16Array(sampleCount);

  for (let index = 0; index < sampleCount; index += 1) {
    samples[index] = buffer.readInt16LE(dataOffset + index * 2);
  }

  if (format.channelCount !== 1 && format.channelCount !== CHANNEL_COUNT) {
    throw new Error('Countdown clips must be mono or stereo PCM.');
  }

  return {
    samples,
    sampleRate: format.sampleRate,
    channelCount: format.channelCount,
  };
}

function upmixToStereo(samples: Int16Array): Int16Array {
  const stereo = new Int16Array(samples.length * CHANNEL_COUNT);

  for (let index = 0; index < samples.length; index += 1) {
    const sample = samples[index];
    const stereoIndex = index * CHANNEL_COUNT;
    stereo[stereoIndex] = sample;
    stereo[stereoIndex + 1] = sample;
  }

  return stereo;
}

function resampleStereo(samples: Int16Array, inputSampleRate: number): Int16Array {
  if (inputSampleRate === SAMPLE_RATE) {
    return samples;
  }

  if (inputSampleRate <= 0) {
    throw new Error('Countdown clips must use a positive sample rate.');
  }

  const inputFrameCount = Math.floor(samples.length / CHANNEL_COUNT);
  const outputFrameCount = Math.max(1, Math.round(inputFrameCount * SAMPLE_RATE / inputSampleRate));
  const resampled = new Int16Array(outputFrameCount * CHANNEL_COUNT);

  for (let outputFrame = 0; outputFrame < outputFrameCount; outputFrame += 1) {
    const inputPosition = outputFrame * inputSampleRate / SAMPLE_RATE;
    const leftFrame = Math.floor(inputPosition);
    const rightFrame = Math.min(leftFrame + 1, inputFrameCount - 1);
    const fraction = inputPosition - leftFrame;

    for (let channel = 0; channel < CHANNEL_COUNT; channel += 1) {
      const leftSample = samples[leftFrame * CHANNEL_COUNT + channel];
      const rightSample = samples[rightFrame * CHANNEL_COUNT + channel];
      const interpolated = leftSample + (rightSample - leftSample) * fraction;
      resampled[outputFrame * CHANNEL_COUNT + channel] = Math.round(interpolated);
    }
  }

  return resampled;
}

function normalizeClip(buffer: Buffer): CountdownClip {
  const decoded = decodePcm16(buffer);
  const stereoSamples = decoded.channelCount === CHANNEL_COUNT ? decoded.samples : upmixToStereo(decoded.samples);
  const samples = resampleStereo(stereoSamples, decoded.sampleRate);

  return {
    samples,
    durationSeconds: samples.length / CHANNEL_COUNT / SAMPLE_RATE,
  };
}

function deriveClip(source: CountdownClip, trimSeconds: number): CountdownClip {
  const trimFrames = Math.max(0, Math.round(trimSeconds * SAMPLE_RATE));
  const trimSamples = trimFrames * CHANNEL_COUNT;

  if (trimSamples >= source.samples.length) {
    throw new Error('Derived countdown clip trim exceeded source duration.');
  }

  const samples = source.samples.slice(trimSamples);

  return {
    samples,
    durationSeconds: samples.length / CHANNEL_COUNT / SAMPLE_RATE,
  };
}

function getCountdownDirectory(): string {
  return path.resolve(process.cwd(), 'assets', 'countdowns');
}

function getClipPath(fileName: string): string {
  return path.resolve(getCountdownDirectory(), fileName);
}

function getExactClipFileName(startCount: number): string {
  return `${startCount}-to-0.wav`;
}

function getFallbackThirtyFileName(fileNames: string[]): string | undefined {
  return fileNames.find((fileName) => fileName.toLowerCase().endsWith('30-to-0.wav'));
}

export class CountdownClipLibrary {
  private readonly clips = new Map<number, CountdownClip>();
  private preloadPromise?: Promise<void>;

  async preload(): Promise<void> {
    if (!this.preloadPromise) {
      this.preloadPromise = this.loadAvailableClips();
    }

    await this.preloadPromise;
  }

  private async loadAvailableClips(): Promise<void> {
    const directory = getCountdownDirectory();
    const fileNames = await readdir(directory);

    for (const startCount of COUNTDOWN_CLIP_STARTS) {
      const exactFileName = getExactClipFileName(startCount);
      if (!fileNames.includes(exactFileName)) {
        continue;
      }

      this.clips.set(startCount, await this.readClip(exactFileName));
    }

    let thirtyClip = this.clips.get(30);

    if (!thirtyClip) {
      const fallbackThirtyFileName = getFallbackThirtyFileName(fileNames);
      if (fallbackThirtyFileName) {
        thirtyClip = await this.readClip(fallbackThirtyFileName);
        this.clips.set(30, thirtyClip);
      }
    }

    if (!thirtyClip) {
      return;
    }

    for (const startCount of COUNTDOWN_CLIP_STARTS) {
      if (startCount >= 30 || this.clips.has(startCount)) {
        continue;
      }

      this.clips.set(startCount, deriveClip(thirtyClip, 30 - startCount));
    }
  }

  private async readClip(fileName: string): Promise<CountdownClip> {
    const file = await readFile(getClipPath(fileName));
    return normalizeClip(file);
  }

  getClip(startCount: number): CountdownClip {
    const clip = this.clips.get(startCount);

    if (!clip) {
      throw new Error(`Missing bundled countdown clip for ${startCount} to 0.`);
    }

    return clip;
  }
}