import type { BodyId } from '../engines/astronomy/bodies';

/** What the picture of each body is based on, and where it departs from reality. */
export const APPEARANCE: Readonly<Record<BodyId, string>> = {
  sun: 'Drawn as through a solar filter. Spot groups have their recorded places and sizes; the shape of single spots, the texture, prominences and corona are illustrative. Flares are recorded events, brightened.',
  mercury: 'MESSENGER photo mosaic. The mosaic is grey, so colour is not shown.',
  venus: 'Cloud tops, which look almost blank in visible light. Haze colour is approximate.',
  earth:
    'Blue Marble surface. Clouds are one real day, 20 March 2024, and do not move. City lights are brightened.',
  moon: 'Lunar Reconnaissance Orbiter mosaic. The red of an eclipse is brightened.',
  mars: 'Viking mosaic with colour added by USGS. Dust haze colour is approximate.',
  jupiter: 'Cassini map from December 2000. Storms have drifted since then.',
  saturn:
    'Cassini map. Ring gaps and density are measured by Voyager 2; ring colour is approximate.',
  uranus: 'Representative colour only. No public global map was found.',
  neptune: 'Representative colour only. No public global map was found.',
};
