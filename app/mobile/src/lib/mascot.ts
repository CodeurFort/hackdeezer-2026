// La Taupe: one image per skin and pose, plus accessories pinned to anchor points of each pose.
// Art contract: poses on a square 1024 canvas, every skin traced over the same mole; accessories on a 256 canvas
// whose centre is the point that lands on the anchor. Replace the placeholder files keeping their names.

export const CANVAS = 1024;
export const ACCESSORY_CANVAS = 256;

export type Pose = 'sorting' | 'tunnel' | 'telescope' | 'map';
export type Slot = 'head' | 'face' | 'neck';
/** Where an accessory's centre goes, in pixels of the 1024 canvas, with its tilt in degrees and its scale. */
type Anchor = { x: number; y: number; rotate: number; scale: number };

export const SKINS = {
  classic: {
    name: 'Classic',
    poses: {
      sorting: require('../../assets/mascot/classic/sorting.png'),
      tunnel: require('../../assets/mascot/classic/tunnel.png'),
      telescope: require('../../assets/mascot/classic/telescope.png'),
      map: require('../../assets/mascot/classic/map.png'),
    },
  },
  night: {
    name: 'Night',
    poses: {
      sorting: require('../../assets/mascot/night/sorting.png'),
      tunnel: require('../../assets/mascot/night/tunnel.png'),
      telescope: require('../../assets/mascot/night/telescope.png'),
      map: require('../../assets/mascot/night/map.png'),
    },
  },
  gold: {
    name: 'Gold',
    poses: {
      sorting: require('../../assets/mascot/gold/sorting.png'),
      tunnel: require('../../assets/mascot/gold/tunnel.png'),
      telescope: require('../../assets/mascot/gold/telescope.png'),
      map: require('../../assets/mascot/gold/map.png'),
    },
  },
} satisfies Record<string, { name: string; poses: Record<Pose, number> }>;

export const ACCESSORIES = {
  'top-hat': { name: 'Top hat', slot: 'head', image: require('../../assets/mascot/accessories/top-hat.png') },
  crown: { name: 'Crown', slot: 'head', image: require('../../assets/mascot/accessories/crown.png') },
  glasses: { name: 'Glasses', slot: 'face', image: require('../../assets/mascot/accessories/glasses.png') },
  shades: { name: 'Shades', slot: 'face', image: require('../../assets/mascot/accessories/shades.png') },
  scarf: { name: 'Scarf', slot: 'neck', image: require('../../assets/mascot/accessories/scarf.png') },
} satisfies Record<string, { name: string; slot: Slot; image: number }>;

// The placeholder mole stands the same way in every pose; real poses each get their own numbers.
const PLACEHOLDER: Record<Slot, Anchor> = {
  head: { x: 512, y: 190, rotate: -8, scale: 1.1 },
  face: { x: 512, y: 384, rotate: 0, scale: 1.25 },
  neck: { x: 512, y: 545, rotate: 0, scale: 1.3 },
};
export const ANCHORS: Record<Pose, Record<Slot, Anchor>> = {
  sorting: PLACEHOLDER,
  tunnel: PLACEHOLDER,
  telescope: PLACEHOLDER,
  map: PLACEHOLDER,
};

export type Skin = keyof typeof SKINS;
export type Accessory = keyof typeof ACCESSORIES;
export type Look = { skin: Skin } & Partial<Record<Slot, Accessory>>;
export const DEFAULT_LOOK: Look = { skin: 'classic' };

/** Drops what a saved look names but the app no longer ships, so new art never crashes an old save. */
export const validLook = (look: Look): Look => ({
  skin: look.skin in SKINS ? look.skin : 'classic',
  ...Object.fromEntries(
    Object.entries(look).filter(([slot, a]) => slot !== 'skin' && a in ACCESSORIES && ACCESSORIES[a as Accessory].slot === slot),
  ),
});
