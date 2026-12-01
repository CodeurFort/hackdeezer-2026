# Mo to dress: where the drawings come from

Eugene's mascot to dress (`components/mascot.tsx`, `app/mascot.tsx`, `lib/mascot.ts`) shipped with placeholder shapes. On 29 November they were replaced by Mo, drawn flat (Aurian: on a phone, a 3D loop while a streaming app scrolls is too much), all made with Higgsfield, GPT Image 2.6, transparent background, high quality, 2K.

## The four poses (`classic/*.webp`)
One sheet, 2×2, Mo's four 3D stills of the app as references (`assets/mo/spyglass.webp`, `map.webp`, `coherence.webp`, `exploration.webp`):
Mascot sheet for a music discovery app. Mo is a cute mole, drawn as a clean flat 2D vector illustration: sticker style, smooth rounded shapes, flat colours with one soft shade per colour, thin dark-plum outlines, no gradients, no texture, no photographic detail. Keep his identity from the reference renders: dusty mauve-brown fur, round body, small dark eyes, pink nose, big over-ear headphones with a small music-note badge, a miner's headlamp with a glowing violet lamp (#A238FF), small pale claws. Four full-body poses in a 2x2 grid, each centred in its own quarter with generous empty space around it, all four the same size and scale, feet on the same baseline, body facing the viewer with the head clearly visible (top of the head, both eyes and the neck unobstructed, so a hat, glasses or a scarf could be added later): top-left, looking through a brass spyglass held to one eye; top-right, holding an unrolled parchment treasure map with a red X; bottom-left, sorting a small pile of violet gems in his paws; bottom-right, holding a small shovel, a sack of gems on his back. Transparent background, nothing else in the image.

Each pose was cut out by its connected pixels (the spyglass crossed into the next quarter), scaled to 86 % on a 1024 canvas, feet at y 994 (room above for a hat), and saved at 768 px in WebP.

## The coats (`night/`, `gold/`)
The same drawings with only the fur recoloured, by script: fur measured at hue 0.959 to 0.971, saturation 0.32 to 0.39, value 0.56 to 0.70 (paw pads at value 0.82 and the nose stay pink), small specks of texture filled by a 3 px closing; Night turns the fur indigo (hue 0.70), Gold honey (hue 0.085, brighter). Same outline in every coat, so the accessories keep their anchors.

## The accessories (`accessories/*.png`)
One sheet, 3×2, the classic sheet as style reference: a small black top hat with a violet band, a small golden crown with three violet gems, round thin-rimmed glasses, dark sunglasses with a violet glint, a knitted scarf in violet and pink stripes. Each cut out on a 256 canvas (92 %), centred; the hats stand on the canvas's base (y 246).

## The anchors (`lib/mascot.ts`)
Read on the art, pose by pose: the hat 1.35 eye spans wide, sunk 18 px into the top of the head; the glasses 1.95 eye spans wide, between the eyes, tilted with them; the scarf 1.6 eye spans wide, its loop under the chin. Checked by dressing each pose in every accessory, and in the app's Dress Mo screen.
