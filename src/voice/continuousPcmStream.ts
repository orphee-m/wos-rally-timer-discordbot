import { Readable } from 'node:stream';
import { BYTES_PER_FRAME } from '../config/audio.js';
import { AudioMixer } from './audioMixer.js';

export class ContinuousPcmStream extends Readable {
  private shuttingDown = false;

  constructor(private readonly mixer: AudioMixer) {
    super({ highWaterMark: BYTES_PER_FRAME * 12 });
  }

  override _read(size: number): void {
    if (this.shuttingDown) {
      return;
    }

    const targetBytes = Math.max(size, BYTES_PER_FRAME);
    const framesToBuffer = Math.max(1, Math.ceil(targetBytes / BYTES_PER_FRAME));

    for (let index = 0; index < framesToBuffer; index += 1) {
      if (!this.push(this.mixer.renderNextFrame())) {
        break;
      }
    }
  }

  shutdown(): void {
    this.shuttingDown = true;
    this.push(null);
  }
}
