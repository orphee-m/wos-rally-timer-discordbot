import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { CHANNEL_COUNT, SAMPLE_RATE } from '../config/audio.js';

export const COUNTDOWN_CLIP_STARTS = [10, 15, 20, 25, 30, 35, 40] as const;

interface CountdownClip {
  samples: Int16Array;
  durationSeconds: number;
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

function decodePcm16(buffer: Buffer): Int16Array {
  const { format, dataOffset, dataSize } = readWaveFormat(buffer);

  if (format.audioFormat !== 1) {
    throw new Error('Countdown clips must use PCM encoding.');
  }

  if (format.bitsPerSample !== 16) {
    throw new Error('Countdown clips must use 16-bit PCM.');
  }

  if (format.sampleRate !== SAMPLE_RATE) {
    throw new Error(`Countdown clips must use ${SAMPLE_RATE} Hz audio.`);
  }

  const sampleCount = Math.floor(dataSize / 2);
  const monoOrStereo = new Int16Array(sampleCount);

  for (let index = 0; index < sampleCount; index += 1) {
    monoOrStereo[index] = buffer.readInt16LE(dataOffset + index * 2);
  }

  if (format.channelCount === CHANNEL_COUNT) {
    return monoOrStereo;
  }

  if (format.channelCount !== 1) {
    throw new Error('Countdown clips must be mono or stereo PCM.');
  }

  const stereo = new Int16Array(sampleCount * CHANNEL_COUNT);

  for (let index = 0; index < sampleCount; index += 1) {
    const sample = monoOrStereo[index];
    const stereoIndex = index * CHANNEL_COUNT;
    stereo[stereoIndex] = sample;
    stereo[stereoIndex + 1] = sample;
  }

  return stereo;
}

function getClipPath(startCount: number): string {
  return path.resolve(process.cwd(), 'assets', 'countdowns', `${startCount}-to-0.wav`);
}

export class CountdownClipLibrary {
  private readonly clips = new Map<number, CountdownClip>();
  private preloadPromise?: Promise<void>;

  async preload(): Promise<void> {
    if (!this.preloadPromise) {
      this.preloadPromise = Promise.all(
        COUNTDOWN_CLIP_STARTS.map(async (startCount) => {
          const file = await readFile(getClipPath(startCount));
          const samples = decodePcm16(file);
          this.clips.set(startCount, {
            samples,
            durationSeconds: samples.length / CHANNEL_COUNT / SAMPLE_RATE,
          });
        }),
      ).then(() => undefined);
    }

    await this.preloadPromise;
  }

  getClip(startCount: number): CountdownClip {
    const clip = this.clips.get(startCount);

    if (!clip) {
      throw new Error(`Missing bundled countdown clip for ${startCount} to 0.`);
    }

    return clip;
  }
}