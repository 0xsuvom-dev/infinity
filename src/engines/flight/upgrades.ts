/*
 * Upgrades and paint for the player's ship. All of it is invented, like the ship. Stars can be won
 * without any upgrade in the normal missions; the hard ones are made for an upgraded ship.
 */

export const UPGRADE_IDS = ['engine', 'battery', 'steering', 'armour'] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];
export type Levels = Readonly<Record<UpgradeId, number>>;

/** Points for each next level. */
export const UPGRADE_COSTS = [200, 600, 1200] as const;
export const MAX_LEVEL = UPGRADE_COSTS.length;

export const UPGRADES: readonly { id: UpgradeId; name: string; text: string }[] = [
  { id: 'engine', name: 'Engine', text: 'Fly faster' },
  { id: 'battery', name: 'Battery', text: 'Boost for longer' },
  { id: 'steering', name: 'Steering', text: 'Turn tighter' },
  { id: 'armour', name: 'Armour', text: 'Survive a hit by rock or ice per level, and resist radiation' },
];

/** How a ship flies, relative to one without upgrades. */
export interface Performance {
  readonly speed: number;
  readonly boostTime: number;
  readonly recharge: number;
  readonly turning: number;
  /** Hits by rock or ice that it survives. The ground is always fatal. */
  readonly hits: number;
  readonly radiation: number;
}

export const performanceOf = ({ engine, battery, steering, armour }: Levels): Performance => ({
  speed: 1 + 0.06 * engine,
  boostTime: 1 + 0.3 * battery,
  recharge: 1 + 0.2 * battery,
  turning: 1 + 0.2 * steering,
  hits: armour,
  radiation: 1 - 0.17 * armour,
});

export const STOCK: Performance = performanceOf({ engine: 0, battery: 0, steering: 0, armour: 0 });

export const PAINT_IDS = ['white', 'night', 'mars', 'neptune', 'gold'] as const;
export type PaintId = (typeof PAINT_IDS)[number];

export interface Paint {
  readonly id: PaintId;
  readonly name: string;
  /** Stars that open it. */
  readonly needs: number;
  readonly hull: string;
  readonly accent: string;
  readonly metalness: number;
  readonly flame: string;
}

export const PAINTS: readonly Paint[] = [
  { id: 'white', name: 'White', needs: 0, hull: '#ffffff', accent: '#d9641e', metalness: 0.35, flame: '#c4e7ff' },
  { id: 'night', name: 'Night', needs: 5, hull: '#2b3036', accent: '#2fb8d6', metalness: 0.7, flame: '#8fdcff' },
  { id: 'mars', name: 'Mars red', needs: 10, hull: '#a8341f', accent: '#ece6da', metalness: 0.4, flame: '#ffc58f' },
  { id: 'neptune', name: 'Neptune blue', needs: 18, hull: '#2c55b0', accent: '#e9c64a', metalness: 0.5, flame: '#a9b8ff' },
  { id: 'gold', name: 'Gold', needs: 28, hull: '#e0a33a', accent: '#17191c', metalness: 0.95, flame: '#ffe2a8' },
];
