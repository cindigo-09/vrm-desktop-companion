// CSP-safe AudioWorklet processor: downsamples mic audio to 16 kHz 16-bit LE mono PCM (~80 ms chunks)
class Pcm16kProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 16000;
    this.ratio = sampleRate / this.targetRate;
    this.readPos = 0;
    this.chunkSamples = 1280; // 80 ms @ 16 kHz
    this.outBuf = new Int16Array(this.chunkSamples);
    this.outIdx = 0;
    this.prevTail = new Float32Array(0);
  }

  process(inputs) {
    const channel = inputs?.[0]?.[0];
    if (!channel || !channel.length) return true;

    // Combine leftover tail with current frame for glitch-free linear resampling
    let src = channel;
    if (this.prevTail.length > 0) {
      src = new Float32Array(this.prevTail.length + channel.length);
      src.set(this.prevTail, 0);
      src.set(channel, this.prevTail.length);
    }

    while (this.readPos + 1 < src.length) {
      const idx = Math.floor(this.readPos);
      const frac = this.readPos - idx;
      const sample = src[idx] * (1 - frac) + src[idx + 1] * frac;
      const clamped = Math.max(-1, Math.min(1, sample));
      this.outBuf[this.outIdx++] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
      this.readPos += this.ratio;

      if (this.outIdx >= this.chunkSamples) {
        const copy = new Int16Array(this.outBuf);
        this.port.postMessage(copy.buffer, [copy.buffer]);
        this.outIdx = 0;
      }
    }

    const keepFrom = Math.min(src.length, Math.floor(this.readPos));
    this.prevTail = src.slice(keepFrom);
    this.readPos -= keepFrom;
    return true;
  }
}

registerProcessor("pcm-16k-processor", Pcm16kProcessor);
