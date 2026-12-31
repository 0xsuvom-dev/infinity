import { extend, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BufferAttribute, BufferGeometry, Color, Line } from 'three';
import { useUiStore } from '../../stores/uiStore';
import { smoothstep } from '../camera/orbitCamera';
import { heliocentricFactor } from '../coordinates/mapScale';
import type { Vec3 } from '../coordinates/vec3';
import { CRAFT_ID } from '../missions/craft';
import type { Segment } from '../missions/trajectory';
import { showsPaths, simulation } from '../universe/simulation';

// `<line>` is the SVG element, and fiber does not register this name by itself.
extend({ ThreeLine: Line });

const TRAVELLED = 0.95;
const AHEAD = 0.28;
const POINTS_PER_ROW = 5;
/** The line would cut through a view from beside the spacecraft. */
const HIDDEN_WITHIN_KM = 1000;

interface PathPoint {
  readonly jdTdb: number;
  readonly position: Vec3;
}

function createGeometry(points: number): BufferGeometry {
  const { r, g, b } = new Color('#7fd6ee');
  const colors = new Float32Array(points * 4);
  for (let i = 0; i < points; i++) colors.set([r, g, b, 1], i * 4);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points * 3), 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 4));
  return geometry;
}

/** Places a path around `center`. Points in the `skip` period are left out. */
function writePath(
  line: Line,
  path: readonly PathPoint[],
  center: Vec3,
  blend: number,
  skip?: { readonly start: number; readonly end: number },
): void {
  const position = line.geometry.getAttribute('position') as BufferAttribute;
  const color = line.geometry.getAttribute('color') as BufferAttribute;
  const vertices = position.array as Float32Array;
  const colors = color.array as Float32Array;
  const { cameraPosition, jdTdb } = simulation;
  const [cx, cy, cz] = cameraPosition;
  path.forEach(({ jdTdb: time, position: p }, i) => {
    const factor = blend === 0 ? 1 : heliocentricFactor(Math.hypot(p[0], p[1], p[2]), blend);
    // Same axis change as toRenderSpace, written without allocating.
    vertices[i * 3] = center[0] + p[0] * factor - cx;
    vertices[i * 3 + 1] = center[2] + p[2] * factor - cz;
    vertices[i * 3 + 2] = -(center[1] + p[1] * factor - cy);
    const replaced = skip && time >= skip.start && time <= skip.end;
    colors[i * 4 + 3] = replaced ? 0 : time <= jdTdb ? TRAVELLED : AHEAD;
  });
  line.geometry.setDrawRange(0, path.length);
  position.needsUpdate = true;
  color.needsUpdate = true;
}

/**
 * The spacecraft's path around the Sun. During an encounter that part is drawn relative to the
 * planet instead, because there the bend around the planet is what matters.
 */
function Path() {
  const line = useRef<Line>(null);
  const near = useRef<Line>(null);
  const showOrbits = useUiStore((s) => s.showOrbits);
  const { points, encounters, trajectory } = useMemo(() => {
    const { trajectory: path, ephemeris } = simulation;
    const whole = (path?.pathTimes() ?? []).flatMap((jdTdb): PathPoint[] => {
      const position = path?.heliocentric(jdTdb, ephemeris);
      return position ? [{ jdTdb, position }] : [];
    });
    const around = new Map<Segment, PathPoint[]>();
    for (const segment of path?.manifest.segments ?? []) {
      if (path && segment.center !== 'sun') around.set(segment, path.encounterPath(segment, POINTS_PER_ROW));
    }
    return { points: whole, encounters: around, trajectory: path };
  }, []);
  const geometry = useMemo(() => createGeometry(points.length), [points]);
  const nearGeometry = useMemo(
    () => createGeometry(Math.max(...[...encounters.values()].map((p) => p.length), 1)),
    [encounters],
  );

  useFrame(() => {
    if (!line.current || !near.current || !trajectory) return;
    const { camera, display, jdTdb } = simulation;
    const blend = smoothstep(simulation.mapBlend);
    const segment = trajectory.segmentAt(jdTdb);
    const encounter = segment && blend === 0 ? encounters.get(segment) : undefined;
    const span = segment && encounter ? trajectory.span(segment) : undefined;
    const hidden = camera.focus === CRAFT_ID && blend === 0 && camera.distanceKm < HIDDEN_WITHIN_KM;

    line.current.visible = !hidden && (showOrbits || encounter !== undefined || showsPaths(simulation));
    near.current.visible = !hidden && encounter !== undefined;
    if (line.current.visible) writePath(line.current, points, display.positions.sun, blend, span);
    if (near.current.visible && encounter && segment) writePath(near.current, encounter, display.positions[segment.center], blend);
  });

  return (
    <>
      <threeLine ref={line} geometry={geometry} frustumCulled={false}>
        <lineBasicMaterial vertexColors transparent depthWrite={false} toneMapped={false} />
      </threeLine>
      <threeLine ref={near} geometry={nearGeometry} frustumCulled={false}>
        <lineBasicMaterial vertexColors transparent depthWrite={false} toneMapped={false} />
      </threeLine>
    </>
  );
}

export function MissionPath() {
  const ready = useUiStore((s) => s.mission === 'ready');
  return ready ? <Path /> : null;
}
