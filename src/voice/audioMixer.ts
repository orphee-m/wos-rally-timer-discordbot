import { BYTES_PER_FRAME, CHANNEL_COUNT, SAMPLE_RATE, SAMPLES_PER_FRAME } from '../config/audio.js';

interface ScheduledTone {
  id: number;
  startSample: number;
  samples: Int16Array;
}

function limitSample(sample: number): number {
  const normalized = sample / 32768;
  const limited = Math.tanh(normalized * 0.85);
  return Math.round(limited * 32767);
}

export class AudioMixer {
  private readonly scheduled: ScheduledTone[] = [];
  private nextToneId = 1;
  private renderedSamples = 0;

  getRenderedSeconds(): number {
    return this.renderedSamples / SAMPLE_RATE;
  }

  scheduleTone(startAtSeconds: number, samples: Int16Array): number {
    const requestedStartSample = Math.max(0, Math.round(startAtSeconds * SAMPLE_RATE));
    const startSample = Math.max(this.renderedSamples, requestedStartSample);
    const scheduledTone: ScheduledTone = {
      id: this.nextToneId,
      startSample,
      samples,
    };

    this.nextToneId += 1;
    this.scheduled.push(scheduledTone);
    return scheduledTone.id;
  }

  renderNextFrame(): Buffer {
    const mixed = new Int32Array(SAMPLES_PER_FRAME * CHANNEL_COUNT);
    const frameStartSample = this.renderedSamples;
    const frameEndSample = frameStartSample + SAMPLES_PER_FRAME;

    for (const tone of this.scheduled) {
      const toneStartFrame = tone.startSample;
      const toneEndFrame = tone.startSample + tone.samples.length / CHANNEL_COUNT;

      if (toneEndFrame <= frameStartSample || toneStartFrame >= frameEndSample) {
        continue;
      }

      const writeStart = Math.max(frameStartSample, toneStartFrame);
      const writeEnd = Math.min(frameEndSample, toneEndFrame);

      for (let sampleIndex = writeStart; sampleIndex < writeEnd; sampleIndex += 1) {
        const frameOffset = (sampleIndex - frameStartSample) * CHANNEL_COUNT;
        const toneOffset = (sampleIndex - toneStartFrame) * CHANNEL_COUNT;

        mixed[frameOffset] += tone.samples[toneOffset];
        mixed[frameOffset + 1] += tone.samples[toneOffset + 1];
      }
    }

    this.renderedSamples += SAMPLES_PER_FRAME;
    this.pruneCompletedTones();

    const output = Buffer.alloc(BYTES_PER_FRAME);

    for (let index = 0; index < mixed.length; index += 1) {
      output.writeInt16LE(limitSample(mixed[index]), index * 2);
    }

    return output;
  }

  private pruneCompletedTones(): void {
    for (let index = this.scheduled.length - 1; index >= 0; index -= 1) {
      const tone = this.scheduled[index];
      const toneEndSample = tone.startSample + tone.samples.length / CHANNEL_COUNT;

      if (toneEndSample <= this.renderedSamples) {
        this.scheduled.splice(index, 1);
      }
    }
  }
}
