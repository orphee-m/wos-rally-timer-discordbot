import { Readable } from 'node:stream';
import { FRAME_DURATION_MS } from '../config/audio.js';
import { AudioMixer } from './audioMixer.js';

export class ContinuousPcmStream extends Readable {
  private interval?: NodeJS.Timeout;

  constructor(private readonly mixer: AudioMixer) {
    super();
  }

  override _read(): void {
    if (this.interval) {
      return;
    }

    this.interval = setInterval(() => {
      this.push(this.mixer.renderNextFrame());
    }, FRAME_DURATION_MS);
  }

  shutdown(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = undefined;
    }

    this.push(null);
  }
}
