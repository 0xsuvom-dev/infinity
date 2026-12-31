import type { FlightEvent } from '../flight/flight';

/** Sounds made in the browser while playing, so no recordings are needed. Space itself is silent. */
export interface FlightSound {
  readonly play: (event: FlightEvent | 'alarm') => void;
  /** `power` from 0 to 1. */
  readonly engine: (power: number) => void;
  readonly mute: (muted: boolean) => void;
  readonly close: () => void;
}

const VOLUME = 0.35;

export function createFlightSound(muted: boolean): FlightSound {
  const context = new AudioContext();
  const output = new GainNode(context, { gain: muted ? 0 : VOLUME });
  output.connect(new DynamicsCompressorNode(context)).connect(context.destination);

  const noise = new AudioBuffer({ length: context.sampleRate * 2, sampleRate: context.sampleRate });
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const engineGain = new GainNode(context, { gain: 0 });
  const engineFilter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 160, Q: 0.8 });
  const rumble = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
  const hum = new OscillatorNode(context, { type: 'sawtooth', frequency: 46 });
  const humGain = new GainNode(context, { gain: 0.25 });
  rumble.connect(engineFilter);
  hum.connect(humGain).connect(engineFilter);
  engineFilter.connect(engineGain).connect(output);
  rumble.start();
  hum.start();

  const tone = (
    frequency: number, delay: number, seconds: number, gain: number, type: OscillatorType = 'sine', slideTo = frequency,
  ) => {
    const start = context.currentTime + delay;
    const oscillator = new OscillatorNode(context, { type, frequency });
    const envelope = new GainNode(context, { gain: 0 });
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    oscillator.connect(envelope).connect(output);
    oscillator.start(start);
    oscillator.stop(start + seconds);
  };

  const burst = (seconds: number, gain: number) => {
    const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 1400 });
    const envelope = new GainNode(context, { gain });
    filter.frequency.exponentialRampToValueAtTime(60, context.currentTime + seconds);
    envelope.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds);
    source.connect(filter).connect(envelope).connect(output);
    source.start();
    source.stop(context.currentTime + seconds);
  };

  return {
    play: (event) => {
      switch (event) {
        case 'count': return tone(440, 0, 0.18, 0.35);
        case 'go':
          tone(880, 0, 0.5, 0.4);
          return burst(1.1, 0.5);
        case 'gate':
          tone(784, 0, 0.35, 0.35, 'triangle');
          return tone(1175, 0.07, 0.5, 0.35, 'triangle');
        case 'hit':
          burst(0.6, 1.2);
          return tone(210, 0, 0.45, 0.5, 'square', 70);
        case 'near': return burst(0.35, 0.8);
        case 'won':
          [523, 659, 784, 1047].forEach((note, i) => tone(note, i * 0.11, 1.1, 0.3, 'triangle'));
          return;
        case 'lost':
          burst(1.8, 1.4);
          return tone(130, 0, 1.4, 0.7, 'sine', 32);
        case 'alarm': return tone(620, 0, 0.16, 0.16, 'square', 520);
      }
    },
    engine: (power) => {
      const now = context.currentTime;
      engineGain.gain.setTargetAtTime(power * 0.75, now, 0.09);
      engineFilter.frequency.setTargetAtTime(110 + 900 * power * power, now, 0.12);
      hum.frequency.setTargetAtTime(40 + 45 * power, now, 0.15);
    },
    mute: (value) => output.gain.setTargetAtTime(value ? 0 : VOLUME, context.currentTime, 0.02),
    close: () => void context.close(),
  };
}
