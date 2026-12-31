import type { FocusId } from '../engines/missions/craft';

/** One plain sentence or two about each place. Numbers follow from the values in bodies.ts. */
export const INTRO: Readonly<Record<FocusId, string>> = {
  sun: 'Our star. About 109 Earths would fit side by side across it.',
  mercury: 'The smallest planet, and the closest to the Sun. A year here lasts 88 days.',
  venus: 'Almost as big as Earth, but wrapped in thick clouds and hot enough to melt lead.',
  earth: 'Home. Turn it around to find the night side and its city lights.',
  moon: 'The only world beyond Earth that people have walked on.',
  mars: 'A cold desert world, about half as wide as Earth.',
  jupiter: 'The biggest planet. About eleven Earths would fit side by side across it.',
  saturn: 'Its rings are countless pieces of ice and rock. They are very wide, but very thin.',
  uranus: 'An ice giant that is tipped over, so it goes around the Sun on its side.',
  neptune: 'The farthest planet from the Sun. A year here lasts 165 Earth years.',
  'voyager-2': 'Launched in 1977 and still flying. No other spacecraft has visited all four giant planets.',
};
