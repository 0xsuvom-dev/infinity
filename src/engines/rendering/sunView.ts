import { Group, Matrix4, Mesh, Vector3, type SphereGeometry } from 'three';
import {
  flareBrightness,
  flareFlux,
  solarDirection,
  type SolarActivity,
} from '../astronomy/solarActivity';
import { createLoopGeometry, createLoopMaterial } from './flareLoops';
import { smoothstepBetween } from './exposure';
import {
  CORONA_RADIUS,
  createCoronaMaterial,
  createSunMaterial,
  createSunUniforms,
  MAX_FLARES,
} from './sunMaterial';
import { createSpotTexture, writeSpots } from './sunspots';

/** Spots change over hours, so their texture is written again only after this much time. */
const SPOT_REFRESH_MS = 600_000;
/** Animation repeats after this long, before the noise loses precision. */
const LOOP_SECONDS = 3600;

const axisX = new Vector3();
const axisY = new Vector3();
const axisZ = new Vector3();
const basis = new Matrix4();

/** Size on the disc from 0 to 1 for M1 to about X10, one step per factor of ten in X-rays. */
export const flareScale = (size: string): number =>
  Math.min(1, 0.3 + 0.35 * Math.log10(flareFlux(size) / 1e-5));

/** The Sun's surface, corona and flares. `parts` belongs inside the Sun's mesh. */
export class SunView {
  readonly parts = new Group();
  private readonly spots = createSpotTexture();
  private readonly uniforms = createSunUniforms(this.spots);
  readonly material = createSunMaterial(this.uniforms);
  private readonly corona = createCoronaMaterial(this.uniforms);
  private readonly loopGeometry = createLoopGeometry();
  private readonly loops = Array.from({ length: MAX_FLARES }, () => {
    const mesh = new Mesh(this.loopGeometry, createLoopMaterial());
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    return mesh;
  });
  private spotsMs = Number.NaN;
  private written: SolarActivity | undefined;

  constructor(sphere: SphereGeometry) {
    const corona = new Mesh(sphere, this.corona);
    corona.scale.setScalar(CORONA_RADIUS);
    this.parts.add(corona, ...this.loops);
  }

  /** `seconds` is the time to animate by; 0 holds the surface still. */
  update(
    level: number,
    activity: SolarActivity | undefined,
    utcMs: number,
    seconds: number,
    showFlares: boolean,
  ): void {
    const { uniforms } = this;
    uniforms.level.value = level;
    uniforms.filterAmount.value = 1 - smoothstepBetween(4, 14, level);
    uniforms.time.value = (uniforms.time.value + seconds) % LOOP_SECONDS;
    this.parts.visible = uniforms.filterAmount.value > 0;

    if (
      activity &&
      (this.written !== activity || !(Math.abs(utcMs - this.spotsMs) < SPOT_REFRESH_MS))
    ) {
      uniforms.groupCount.value = writeSpots(this.spots, activity.groupsAt(utcMs));
      this.spotsMs = utcMs;
      this.written = activity;
    }

    const flares = showFlares && activity ? activity.flaresAt(utcMs).filter((f) => f.place) : [];
    this.loops.forEach((mesh, i) => {
      const flare = flares[i];
      const uniform = uniforms.flares.value[i];
      const { power, time } = mesh.material.uniforms;
      mesh.visible = flare !== undefined;
      if (!flare?.place) {
        uniform?.set(0, 0, 0, 0);
        return;
      }
      const scale = flareScale(flare.size);
      const brightness = flareBrightness(flare, utcMs) * scale;
      const up = solarDirection(flare.place.latitudeDeg, flare.place.longitudeDeg);
      uniform?.set(...up, brightness);
      if (power) power.value = brightness * level * 0.7;
      if (time) time.value = uniforms.time.value;
      // Arches stand on the surface, span east to west and grow while the flare fades.
      const age = Math.max(0, utcMs - flare.startMs) / (flare.endMs - flare.startMs);
      const height = (0.04 + 0.08 * scale) * (0.6 + 0.4 * Math.min(age, 2));
      axisY.set(...up);
      axisX.set(axisY.z, 0, -axisY.x).normalize();
      axisZ.crossVectors(axisX, axisY);
      mesh.matrix
        .copy(basis.makeBasis(axisX, axisY, axisZ))
        .scale(axisX.set(height, height, height))
        .setPosition(axisY);
    });
  }

  dispose(): void {
    for (const resource of [this.material, this.corona, this.loopGeometry, this.spots]) {
      resource.dispose();
    }
    for (const { material } of this.loops) material.dispose();
  }
}
