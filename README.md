# Snow Globe · Winter Dream

A 360° interactive Christmas snow globe and polar winter courtyard built procedurally with **Three.js + WebGL 2**. From the glowing miniature village, looping steam express, and flying Santa sleigh inside the handblown glass dome, to the towering polar blue-spruce tree, frost-white winter stag, Victorian gas street lamp, 360° Milky Way & winter constellations, ray-traced 3D moon, and 3D sky fireworks outside — every piece of geometry, PBR material, volumetric snow mist, and Swiss music-box chime is synthesized in real time by code.

> **Live Demo (GitHub Pages):** https://wyhcxy11-del.github.io/snow-globe-winter-dream/  
> **Fast Mirror (Mobile / WeChat friendly):** https://html.cafe/xa1eed477

![Snow Globe · Winter Dream panoramic view featuring the monumental polar blue-spruce tree, handblown glass snow globe, 3D ray-traced moon, Milky Way constellations, and Victorian street lamp](docs/preview.png)

![3D Christmas sky fireworks blooming behind the starry sky and refracting through the snow globe glass](docs/preview-fireworks.png)

## Highlights

- **Frosted-Window Opening Ceremony**: Opens on a wintry frost-rimmed window with a customizable greeting and floating 3D ice crystal. Tap anywhere to melt the frost and glide into the 3D winter courtyard (replay anytime from the settings drawer).
- **360° Miniature World Inside the Glass**:
  - Layered 11-tier spruce Christmas tree (`steady` / `breathe` / `chase` light modes), stone cottage with warm hearth & curling chimney smoke, doorstep snowman that hops and waves on click, 3-car vintage steam train on a closed snow-rim track, and a high-flying Santa sleigh with galloping reindeer & stardust wake.
  - Carved walnut pedestal featuring an **engraved antique-brass front plaque** (live customizable greeting & signature) and a spinning **Victorian brass wind-up key** on the back that toggles the music box.
- **Interactive 360° Outdoor Winter Courtyard**:
  - **Monumental Polar Blue-Spruce Tree**: 14-tier silver-blue fir draped in crimson & champagne velvet swags, European teardrop finials, branch-tip wax candles, 3D 8-point Moravian star, and 6 snow-dusted gift parcels. Click the tree to cycle 4 light modes (including a bespoke **Aurora** palette) with a bottom-to-top ignition wave and cascading starfall sparkles; click the Moravian star for a meteor shower ceremony; click the gifts for a celebratory bounce and winter fortune note.
  - **Victorian Wrought-Iron Street Lamp**: Click (or press `K`) to cycle 4 gas-lamp modes (`Warm Amber` / `Hearth Glow` / `Moonlit Ice-Blue` / `Extinguished`), swinging the holly wreath with damped wind physics and dynamically tinting the snowfield light pool.
  - **Frost-White Winter Stag**: Click for a courtly bow greeting, golden antler shimmer, and sleigh-bell chimes.
- **360° Polar Sky, Ray-Traced Moon & 3D Fireworks**:
  - Procedural 360° Milky Way galaxy band with dark dust rift, 5,200 spectral twinkling stars, 4 feathered winter constellations (Cassiopeia, Orion, Big Dipper, Cygnus), aurora curtains, and a physically ray-traced 3D lunar sphere with maria and crater relief along the terminator.
  - Launch multi-shell **3D Christmas Fireworks** (`F`) that bloom across the starry sky and refract naturally through the glass dome, plus on-demand **Wish Meteor Showers** (`M`) and ascending **Golden Wish Orbs**.
- **WebAudio Swiss Music Box, Postcards & Mobile Optimization**:
  - Zero-dependency WebAudio synthesizer playing *Silent Night*, *Jingle Bells*, and *We Wish You a Merry Christmas*, plus weather-reactive winter wind ambience and bespoke interaction chimes.
  - 4 damped lighting themes (`Polar Night`, `Aurora Violet`, `Warm Hearth`, `Rosy Dawn`), 3 weather modes (`Light Snow`, `Heavy Snow`, `Blizzard` — with crystalline glass rim frost that melts where tapped), one-click archival PNG **Christmas Postcard** capture, shareable URL greeting cards, and adaptive mobile LOD (~43% triangle reduction on mobile viewports).

## Local Development

Requires **Node.js 22+** and a WebGL 2–capable browser:

```sh
npm ci
npm run dev
```

## Testing & Building

```sh
npm test
npm run build
npm run preview
```

Includes 6 automated Node.js test suites under `tests/` covering the volumetric snow pass, 360° camera interaction, camera presets, lighting themes, miniature train & sleigh dome bounds, outdoor courtyard Layer-1 raycast picking, starry sky & constellations, 3D fireworks, glass frost, and mobile LOD. Production builds output to `dist/` and deploy automatically to GitHub Pages via `.github/workflows/deploy.yml`.

## Controls & Shortcuts

- **Mouse / Touch**: Drag sky or snow to orbit 360°; drag the glass dome to turn both camera and miniature village; scroll or pinch to zoom; double-click/double-tap glass (or shake on mobile) to trigger a snowstorm; click any of the 10 interactive 3D props inside or outside the globe; two-finger tap or press `Home` to reset to front overview.
- **Keyboard Shortcuts**:
  - `1`–`7` Switch camera presets (`1` Overview · `2` Tree · `3` Cottage · `4` Train · `5` Pedestal · `6` Aurora Sky · `7` Wide Courtyard)
  - `Space` Shake snow globe · `F` 3D Fireworks · `M` Wish Meteor Shower · `S` Starry Sky Mode
  - `K` Street Lamp Mode · `G` Gift Box Fortune · `L` Tree Light Mode · `T` / `H` Tree / Cottage Glow
  - `B` Music Box · `R` Auto-Orbit · `P` Capture Postcard · `Z` Zen Display Mode · `Home` Reset View

## URL Greeting Card Parameters

Personalize and share a custom snow globe link using query parameters:

```text
https://wyhcxy11-del.github.io/snow-globe-winter-dream/?msg=Merry+Christmas&from=Your+Name&theme=aurora&light=chase&weather=light
```

## Project Structure & Credits

- `src/main.js` — Scene orchestration, post-processing pipeline, and UI state binding
- `src/components/` — Glass dome, interior & exterior Christmas trees, cottage, miniature train, Santa sleigh, snowman, walnut pedestal, brass plaque, wind-up key, winter stag, Victorian street lamp, and sculpted snowfield
- `src/systems/` — Volumetric snow mist, aurora, Milky Way & constellations, 3D fireworks, shooting stars, wish orbs, WebAudio music box, postcard capture, and collapsible frosted-glass control dock
- `tests/` — 6 automated verification suites

Foundational physically-based materials, lighting, and post-processing patterns draw inspiration from [threejs-skills](https://github.com/CloudAI-X/threejs-skills). Builds include the [Three.js MIT License](public/three-LICENSE.txt).
