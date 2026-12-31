import { readFileSync } from 'node:fs';
import { Ephemeris, manifest } from '../../src/engines/astronomy/ephemeris';

const file = readFileSync(`public/${manifest.file}`);
export const testEphemeris = new Ephemeris(
  new Int32Array(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)),
);
