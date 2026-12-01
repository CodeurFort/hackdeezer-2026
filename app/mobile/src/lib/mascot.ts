// Mo, the mole to dress (Eugene's mascot, drawn as Mo on 29 November): one image per coat and pose, plus accessories
// pinned to anchor points of each pose. Art contract: poses on a square 1024 canvas (images 768 px, WebP), every coat the
// same drawing with only the fur recoloured; accessories on a 256 canvas whose centre is the point that lands on the
// anchor (hats stand on the canvas's base, y 246). The art and how it was made: assets/mascot/PROVENANCE.md.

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
      sorting: require('../../assets/mascot/classic/sorting.webp'),
      tunnel: require('../../assets/mascot/classic/tunnel.webp'),
      telescope: require('../../assets/mascot/classic/telescope.webp'),
      map: require('../../assets/mascot/classic/map.webp'),
    },
  },
  night: {
    name: 'Night',
    poses: {
      sorting: require('../../assets/mascot/night/sorting.webp'),
      tunnel: require('../../assets/mascot/night/tunnel.webp'),
      telescope: require('../../assets/mascot/night/telescope.webp'),
      map: require('../../assets/mascot/night/map.webp'),
    },
  },
  gold: {
    name: 'Gold',
    poses: {
      sorting: require('../../assets/mascot/gold/sorting.webp'),
      tunnel: require('../../assets/mascot/gold/tunnel.webp'),
      telescope: require('../../assets/mascot/gold/telescope.webp'),
      map: require('../../assets/mascot/gold/map.webp'),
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

// Where each accessory goes on Mo, pose by pose, read on the art (29 November): the hat stands on the headphone band,
// the glasses span both eyes and tilt with the face, the scarf's loop sits under the chin.
export const ANCHORS: Record<Pose, Record<Slot, Anchor>> = {
  sorting: {
    head: { x: 432.9, y: 117.6, rotate: -14.7, scale: 0.93 },
    face: { x: 542.5, y: 391.3, rotate: -10.7, scale: 1.34 },
    neck: { x: 523.2, y: 664.4, rotate: -5.4, scale: 1.19 },
  },
  tunnel: {
    head: { x: 523.2, y: 131.3, rotate: -4.0, scale: 0.86 },
    face: { x: 615.6, y: 432.1, rotate: 0.0, scale: 1.24 },
    neck: { x: 609.2, y: 654.5, rotate: 0.0, scale: 1.11 },
  },
  telescope: {
    head: { x: 368.4, y: 135.8, rotate: -13.7, scale: 0.87 },
    face: { x: 452.2, y: 419.2, rotate: -9.7, scale: 1.26 },
    neck: { x: 441.5, y: 642.7, rotate: -4.9, scale: 1.13 },
  },
  map: {
    head: { x: 437.6, y: 123.0, rotate: -13.9, scale: 0.86 },
    face: { x: 548.5, y: 419.2, rotate: -9.9, scale: 1.24 },
    neck: { x: 502.1, y: 615.7, rotate: -5.0, scale: 1.11 },
  },
};

export type Skin = keyof typeof SKINS;
export type Accessory = keyof typeof ACCESSORIES;
/** What the listener chose: a coat, the pose Mo stands in on the home's banner, and one accessory per slot. */
export type Look = { skin: Skin; pose?: Pose } & Partial<Record<Slot, Accessory>>;
export const POSES: Pose[] = ['telescope', 'sorting', 'tunnel', 'map'];
export const DEFAULT_LOOK: Look = { skin: 'classic' };

/** Drops what a saved look names but the app no longer ships, so new art never crashes an old save. */
export const validLook = (look: Look): Look => ({
  skin: look.skin in SKINS ? look.skin : 'classic',
  ...(look.pose && POSES.includes(look.pose) ? { pose: look.pose } : {}),
  ...Object.fromEntries(
    Object.entries(look).filter(([slot, a]) => slot !== 'skin' && slot !== 'pose' && a in ACCESSORIES && ACCESSORIES[a as Accessory].slot === slot),
  ),
});
