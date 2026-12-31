import { BODIES, type BodyId } from '../astronomy/bodies';
import { CRAFT_ID, type FocusId } from './craft';

/*
 * Historical record only. Every entry cites its source, and nothing here is fictional.
 */

const NASA = 'https://science.nasa.gov/mission/voyager/voyager-2/';
const NSSDCA = 'https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1977-076A';

export interface MissionMoment {
  readonly id: string;
  readonly title: string;
  readonly utcMs: number;
  /** False when the sources give a day but no time. */
  readonly timeKnown: boolean;
  readonly detail: string;
  readonly source: string;
  /** Planet that the spacecraft is at. */
  readonly planet?: BodyId;
}

export const VOYAGER_2 = {
  name: 'Voyager 2',
  classification: 'Planetary and interstellar probe, NASA/JPL',
  launchMassKg: 721.9,
  antennaMetres: 3.66,
  powerAtLaunchWatts: 470,
  source: NSSDCA,
} as const;

export const nameOf = (id: FocusId): string => (id === CRAFT_ID ? VOYAGER_2.name : BODIES[id].name);

/** At closest approach Voyager 2 was already over the night side of most planets. */
const FLYBY_LEAD_MS = 2 * 3_600_000;
/** The path starts over Earth's night side. An hour later half of Earth in view is sunlit. */
const LAUNCH_DELAY_MS = 2 * 3_600_000;

/** The time a moment's view opens at. */
export const viewTime = ({ utcMs, planet }: MissionMoment): number =>
  !planet ? utcMs : planet === 'earth' ? utcMs + LAUNCH_DELAY_MS : utcMs - FLYBY_LEAD_MS;

/** The trajectory begins 63 minutes after launch, when Voyager 2 had left its parking orbit. */
export const MOMENTS: readonly MissionMoment[] = [
  {
    id: 'launch',
    title: 'Launch',
    utcMs: Date.UTC(1977, 7, 20, 14, 29, 44),
    timeKnown: true,
    detail:
      'It left Cape Canaveral, Florida, 16 days before its twin, Voyager 1.',
    source: NASA,
    planet: 'earth',
  },
  {
    id: 'jupiter',
    title: 'Jupiter',
    utcMs: Date.UTC(1979, 6, 9, 22, 29),
    timeKnown: true,
    detail: 'About 650,000 km above the clouds. It returned some 17,000 pictures of Jupiter and its moons.',
    source: NASA,
    planet: 'jupiter',
  },
  {
    id: 'saturn',
    title: 'Saturn',
    utcMs: Date.UTC(1981, 7, 26, 3, 24),
    timeKnown: true,
    detail: 'About 101,000 km above the clouds. It photographed the spokes and kinks of the rings.',
    source: NASA,
    planet: 'saturn',
  },
  {
    id: 'uranus',
    title: 'Uranus',
    utcMs: Date.UTC(1986, 0, 24, 17, 59),
    timeKnown: true,
    detail: 'The first and only visit. It found 10 new moons, two rings and a tilted magnetic field.',
    source: NASA,
    planet: 'uranus',
  },
  {
    id: 'neptune',
    title: 'Neptune',
    utcMs: Date.UTC(1989, 7, 25, 3, 56),
    timeKnown: true,
    detail: 'The closest flyby, about 4,800 km above the clouds, and still the only visit.',
    source: NASA,
    planet: 'neptune',
  },
  {
    id: 'termination-shock',
    title: 'Termination shock',
    utcMs: Date.UTC(2007, 7, 30),
    timeKnown: false,
    detail: 'It crossed the line where the solar wind slows abruptly.',
    source: NASA,
  },
  {
    id: 'interstellar',
    title: 'Interstellar space',
    utcMs: Date.UTC(2018, 10, 5),
    timeKnown: false,
    detail: 'It left the bubble of solar wind around the Sun, the second spacecraft to do so.',
    source: 'https://www.jpl.nasa.gov/news/nasas-voyager-2-probe-enters-interstellar-space/',
  },
];
