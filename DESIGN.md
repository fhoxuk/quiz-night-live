# Quiz Night Live: design system ("Studio Marquee")

A Saturday-night TV studio: a dark plum stage, warm marquee bulbs, and answers lit like a set. It grows out of the logo (marquee bulbs, gold and purple) and suits a dark living room at night.

The theme is a layer on top of the original styles:

- **TV screen:** `web/tv/marquee.css`, loaded after `tv.css` (also used by the phones' copy of the TV in Online mode).
- **Phones:** `web/play/marquee.css`, loaded after `play.css`.

To change the look, edit the marquee files; the older files only provide layout.

## Colour

| Token | Value | Use |
|---|---|---|
| `--night` | `#0b0a1f` | the deepest background |
| `--plum-900 … --plum-500` | `#12082a` `#170c33` `#1f1142` `#2a1650` `#3a1d6e` | surfaces, from deepest to lightest |
| `--ink` / `--ink-2` / `--ink-3` | `#fff7e6` at 100 / 72 / 50 % | text: primary, secondary, quiet |
| `--bulb` | `#ffcf5a` | marquee gold: primary buttons, scores, the bulb frame, highlights |
| `--aA --aB --aC --aD` | `#ff5d6c` `#3c8cff` `#ffb627` `#a86bff` | answer A–D. **Identical on the TV and the phones.** Dark plum text sits on them. |
| `--ok` / `--bad` | `#2fd58b` / `#ff4f5e` | correct / wrong, true / false |

Player colours (red, orange, yellow, green, teal, blue, purple, pink) stay as chosen by players; they're used for avatar circles, rings and lanes, never for text on dark.

## Type

- **Bricolage Grotesque** (variable, self-hosted in `web/fonts/`): the show's voice. Questions, titles, scores, answer letters, big numbers. Round titles use it condensed (`font-stretch: 82%`).
- **Figtree** (variable, self-hosted): everything else: answers, labels, buttons, captions.
- Numbers are tabular everywhere.
- No gradient lettering, no system display fonts.

## Shapes and depth

- Rounded rectangles everywhere: TV buttons 22px, answers 30px, the question panel 44px; on phones 16–26px.
- Depth comes from soft offset shadows in plum-black (`rgba(4,2,14,…)`), never zero-blur block shadows.
- Hairline borders use `--line` / `--line-2`.

## Icons

`web/shared/icons.js` holds one drawn set (24px grid, 2px round strokes, `currentColor`), called with `ICON('name')`. Emoji are only for things players choose (avatars) and game content (round icons, prizes, mini-game pictures). Never use emoji as interface icons.

## The signature

The question sits in a frame of marquee bulbs. When the answer is revealed, the bulbs chase around the frame (`.qpanel::before`, `@keyframes chase`). Use the bulb motif only there and as the dotted rule under round titles; it shouldn't become wallpaper.

## Motion

- Exponential ease-out (`--ease-out: cubic-bezier(.16,1,.3,1)`).
- The TV app (`.lite`) turns off glow filters and the chase, because the TV's chip is slow.
- `prefers-reduced-motion` stops looping animation.
