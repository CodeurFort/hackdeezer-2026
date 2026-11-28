---
name: Keymotion
description: Mo the mole digs under the style of the songs you love, finds your vein, and brings up artists just starting out.
colors:
  underground: "#0f0d13"
  mine-dark: "#0d0516"
  raised-earth: "#17131d"
  sunk-tunnel: "#09070d"
  stratum: "#2a2234"
  stratum-soft: "#1f1a27"
  lamplit-white: "#f5eff9"
  dusk-lilac: "#bdb1ca"
  faint-lilac: "#958aa4"
  headlamp-violet: "#a238ff"
  headlamp-deep: "#8c24e8"
  lamp-glow: "#c995ff"
  gem-pink: "#ff5c8a"
  gem-blue: "#3d5afe"
  parchment: "#f2dcab"
  parchment-deep: "#dcbb7c"
  map-ink: "#5b3a1d"
  map-red: "#cf3d27"
typography:
  display:
    fontFamily: "Bricolage Grotesque Variable, Avenir Next, system-ui, sans-serif"
    fontSize: "clamp(3.4rem, 7.4vw, 6rem)"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "-0.04em"
    fontVariation: "'wdth' 82"
  headline:
    fontFamily: "Bricolage Grotesque Variable, Avenir Next, system-ui, sans-serif"
    fontSize: "clamp(2.2rem, 4.6vw, 3.8rem)"
    fontWeight: 760
    lineHeight: 1.02
    letterSpacing: "-0.028em"
    fontVariation: "'wdth' 86"
  title:
    fontFamily: "Bricolage Grotesque Variable, Avenir Next, system-ui, sans-serif"
    fontSize: "clamp(1.7rem, 2.8vw, 2.4rem)"
    fontWeight: 780
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Onest Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Onest Variable, system-ui, sans-serif"
    fontSize: "0.72rem"
    fontWeight: 750
    letterSpacing: "0.08em"
rounded:
  thumb: "9px"
  row: "14px"
  field: "18px"
  card: "28px"
  pill: "999px"
spacing:
  gutter: "clamp(16px, 4vw, 48px)"
  measure: "62ch"
components:
  button-primary:
    backgroundColor: "{colors.headlamp-violet}"
    textColor: "#ffffff"
    rounded: "{rounded.pill}"
    padding: "0 26px"
    height: "52px"
  button-primary-hover:
    backgroundColor: "{colors.headlamp-deep}"
  button-quiet:
    backgroundColor: "{colors.raised-earth}"
    textColor: "{colors.lamplit-white}"
    rounded: "{rounded.pill}"
    padding: "0 26px"
    height: "52px"
  input-search:
    backgroundColor: "{colors.raised-earth}"
    textColor: "{colors.lamplit-white}"
    rounded: "{rounded.field}"
    padding: "0 20px 0 52px"
    height: "58px"
  layer-choice:
    backgroundColor: "{colors.raised-earth}"
    rounded: "{rounded.field}"
    padding: "16px 18px"
  gem-card:
    backgroundColor: "{colors.raised-earth}"
    rounded: "{rounded.card}"
    padding: "18px"
  badge-gem:
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "5px 11px"
---

# Design System: Keymotion

## Overview

**Creative North Star: "Mo's underground"**

Keymotion is a dig. Mo, a mole who can barely see and only trusts his ears, digs under the style of the songs you love until he reaches what they share, your vein, and brings two artists just starting out to light. The interface is his underground: a near-black violet field where nothing glows except his headlamp and what he finds. Waiting is never blank, it is Mo digging; an emerging artist is never a row in a list, it is a gem brought up from the earth.

The density is low and the scale is generous: one decision per screen, large type, one primary action. Mo, rendered in 3D, carries every step (mining, holding the treasure map, looking through the spyglass), so the chrome stays quiet around him. Materials are real: Mo, the brass eyepiece and the covers are rendered images, and the treasure map is drawn as ink on parchment, as the reference Aurian gave.

The system refuses the streaming default of a cover grid under a hero with a button, gradient text, glass panels, and any label sitting above a heading.

**Key Characteristics:**
- One strong light, the headlamp violet; everything else is earth and shadow.
- The crystal gradient marks found gems only.
- Condensed, heavy display lettering with a hand-cut feel; a plain, legible text face.
- Content visible from the first frame; motion only settles it, once.

## Colors

A dark violet underground lit by one violet lamp, with a crystal gradient reserved for what Mo finds and a parchment palette for the map.

### Primary
- **Headlamp Violet** (#a238ff): the primary action, the selected state (a picked song, a ranked layer, a playing preview), focus rings through Lamp Glow. White text on it holds 4.6:1.
- **Headlamp Deep** (#8c24e8): the primary action under the pointer; darker, so the white label gains contrast instead of losing it.
- **Lamp Glow** (#c995ff): violet on the dark field where text must read (links, weights, the tunnel actions, focus outlines), 7.5:1 on Underground.

### Secondary
- **Gem Pink** (#ff5c8a) and **Gem Blue** (#3d5afe): the two ends of the crystal gradient, `linear-gradient(135deg, #ff5c8a 0%, #a238ff 52%, #3d5afe 100%)`, cut around an emerging artist's card and on its tag. Under the tag's white text its pink starts deeper, `#cc2f64`, so every point holds 4.5:1 (5.05 at worst; the bright pink gave 3.3).

### Tertiary
- **Parchment** (#f2dcab), **Parchment Deep** (#dcbb7c), **Map Ink** (#5b3a1d) and **Map Red** (#cf3d27): the Treasure map only, its sheet, its pins, its ink and its dashed path and crosses.

### Neutral
- **Underground** (#0f0d13): the page field on every screen.
- **Mine Dark** (#0d0516): the dark around Mo in his renders, sampled from the video's edges; the opening scene blends from it to Underground.
- **Raised Earth** (#17131d): buttons, fields, rows under the pointer, cards.
- **Sunk Tunnel** (#09070d): the inside of a tunnel mouth and the lens glass.
- **Stratum** (#2a2234) and **Stratum Soft** (#1f1a27): hairline borders drawn as inset rings, and hover surfaces.
- **Lamplit White** (#f5eff9), **Dusk Lilac** (#bdb1ca), **Faint Lilac** (#958aa4): text, secondary text (9:1) and tertiary text (5.7:1), tinted from the violet field, never gray.

### Named Rules
**The One Light Rule.** Headlamp Violet is the only strong light on a screen: the primary action and what the listener chose. A second bright colour competing with it means one of them is wrong.

**The Gem Rule.** The crystal gradient belongs to emerging artists alone, as a cut edge and a tag. It never fills text, never decorates a button, never marks a known artist.

## Typography

**Display Font:** Bricolage Grotesque Variable (with Avenir Next, system-ui)
**Body Font:** Onest Variable (with system-ui, -apple-system, Segoe UI)

**Character:** a condensed, heavy grotesque with ink traps that reads hand-cut, like a sign in a mine, set against a calm, open text face that keeps song titles and reasons easy to scan. Both are served by the app itself.

### Hierarchy
- **Display** (800, clamp(3.4rem, 7.4vw, 6rem), 0.9, width 82%, -0.04em): the Keymotion wordmark on the opening, nowhere else.
- **Headline** (760, clamp(2.2rem, 4.6vw, 3.8rem), 1.02, width 86%, -0.028em): the one question or statement of each screen ("Where should Mo dig?", "Your mix", "Your vein").
- **Title** (780, clamp(1.7rem, 2.8vw, 2.4rem), 1.02, -0.03em): the two path names and an emerging artist's name.
- **Body** (400, 1rem to 1.3rem, 1.5 to 1.55): explanations, reasons, song rows; measure kept near 62ch.
- **Label** (750, 0.72rem, 0.08em, uppercase): the gem tag only.

### Named Rules
**The No-Eyebrow Rule.** Nothing sits above a heading. A label that qualifies media rides on the media (the gem tag on the cover); a heading speaks on its own.

## Layout

A centred column capped at 1180px with a fluid gutter of clamp(16px, 4vw, 48px). Each screen holds one task: the opening sets Mo against his name in two columns, the crossroads sets two tunnels side by side, the Treasure map sets the search beside the map (the map stays sticky), the mix sets two gems side by side above the known songs and the remix field. Under 860px every pair stacks in reading order (name, then map, then search), and once the map is ready its next step sticks under the thumb; under 520px a gem's cover sits above its text. Headings get more space above than below; groups are tight (2px to 14px), sections are separated by 24px to 56px.

## Elevation & Depth

Depth comes from light, not from cards lifted off the page: the field is dark, surfaces sit a stratum above it, and the strongest depth is the glow of Mo's lamp and of each tunnel. Shadows carry an offset and a soft blur, and only on what floats in front: the primary button, the play button on a cover, the parchment, the eyepiece.

### Shadow Vocabulary
- **Lamp glow** (`box-shadow: 0 14px 34px -14px rgb(162 56 255 / 0.85)`): the primary button.
- **Lifted control** (`box-shadow: 0 12px 26px -8px rgb(0 0 0 / 0.7)`): the play button on a gem cover.
- **Object on the field** (`filter: drop-shadow(0 26px 40px rgb(0 0 0 / 0.55))`): the parchment map; the eyepiece takes `0 30px 40px rgb(0 0 0 / 0.6)`.
- **Tunnel depth** (`box-shadow: inset 0 0 0 1px #2a2234, inset 0 -50px 70px -30px rgb(0 0 0 / 0.7)`): the inside of a tunnel mouth.

### Named Rules
**The Real Material Rule.** A material is a rendered asset or drawn in its own technique: Mo and the brass eyepiece are images, the map is ink on parchment. A CSS gradient imitating metal, stone or wood is never the material.

## Shapes

Soft and round, like things handled underground: pills for every action, 18px fields and covers, 28px cards, 14px rows, round pins on the map and a round lens. The one recurring silhouette is the tunnel mouth, an arch (`48% 48% 26px 26px / 44% 44% 26px 26px`) with Mo standing on its floor. Borders are inset rings of Stratum, never a stripe on one side.

## Components

### Buttons
- **Shape:** pill (999px), 52px tall (60px for the screen's main action).
- **Primary:** Headlamp Violet with white text, 0 26px, lamp glow shadow.
- **Hover / Focus:** Headlamp Deep under the pointer; a 2px Lamp Glow outline at 3px offset on keyboard focus; a 0.97 press.
- **Quiet:** Raised Earth with a Stratum ring, for the second action of a screen ("Count them all the same", "Two other artists", "Dig somewhere else").

### Inputs / Fields
- **Style:** Raised Earth, 18px radius, Stratum ring, 58px tall, search icon inside.
- **Focus:** a 1.5px Headlamp Violet ring and a soft violet halo; the caret is Lamp Glow.
- **Empty and error states** are sentences, not icons: "Search Deezer, then add a song to the map.", "Deezer did not answer. Try again in a moment."

### Layer choices (what matters)
Five rows in the brand's order (Scale, Chords, Bass, Rhythm, Tempo), each a full-width button: a rank disc on the left (empty, then Headlamp Violet with its number), the name and a plain hint, the resulting weight on the right in Lamp Glow.

### Gem card (emerging artist)
- **Edge:** a 1.5px cut of the crystal gradient around a 28px card.
- **Inside:** the cover (with the gem tag on it and a 58px play button), the artist's name as Title, the song, the fans on Deezer, then the reasons, each led by a small crystal.
- **Playing:** the button becomes pause and a 4px Lamp Glow bar fills the cover's bottom edge.
- **Mo's voice:** the first play of an emerging artist starts with Mo introducing them: three Lamp Glow bars move beside « Mo is introducing … » (transform only, paused with the voice and in a hidden tab), with « Skip to the song ».
- **Support:** a quiet pill at the foot of the card, level with the card beside it; never violet, the play button keeps the one light. In a narrow column a long name leaves the label (the name is the heading above).
- **The wide find (Spyglass):** five gems; on a large screen the closest leads across the row and the four others follow two by two.

### Verynext gauge
A 10px bar sunk into the ground: the others' part in Faint Lilac, the listener's own part (their listen, their gift) as the one Headlamp Violet at its end. It fills once on arrival (transform only); its end state is its own, so it shows even without the animation.

### Treasure map (signature)
The listener's songs (one to three) land on the crosses of an ink-on-parchment map as round cover pins. The dashed path runs lit from the last song placed to the treasure cross; the legs between songs light up as they join, and empty crosses keep a faint trail. A pin removes its song.

### Spyglass eyepiece (signature)
A rendered brass eyepiece with the listener's favourite covers sliding through its glass while Mo listens, above the four steps of the dig lit one by one.

### Navigation
A quiet top bar: back on the left, the wordmark at Title scale in the centre.

## Do's and Don'ts

### Do:
- **Do** keep Headlamp Violet (#a238ff) for the primary action and what the listener chose, and Lamp Glow (#c995ff) for violet text on the dark field.
- **Do** show every text and action from the first frame; entrance motion only settles them (translateY 10px, 640ms, `cubic-bezier(0.16, 1, 0.3, 1)`).
- **Do** keep the one authored moment on the opening: Mo's lamp swinging its glow onto the name, once.
- **Do** pause every decorative loop (dust, the lens strip, the mining video) in a hidden tab, off screen, after 30s idle, and under reduced motion.
- **Do** theme the browser's own surfaces: selection, caret, focus outline, scrollbars, tabular figures for counts.

### Don't:
- **Don't** put a label or tag above a heading.
- **Don't** fill text with a gradient, or use the crystal gradient for anything but an emerging artist.
- **Don't** imitate a material with CSS (brass, stone, wood); render it or draw it in its own technique.
- **Don't** hide content behind an entrance animation, or loop a decorative effect behind a blurred surface.
- **Don't** fade a square video with a circular mask; feather its edges and match the field to its sampled colour.
