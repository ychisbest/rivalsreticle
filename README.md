# RivalsReticle

100% browser-local crosshair generator, 60fps interactive firing range, and two-way 13-segment import code editor built with Astro, Preact, and HTML5 Canvas.

> **Disclaimer:** Independent fan tool. **Not affiliated with, endorsed by, or sponsored by Marvel or NetEase.** All trademarks belong to their respective owners.

- **Crosshair Generator & Live Firing Range:** [https://rivalsreticle.com/](https://rivalsreticle.com/)
- **Crosshair Code Library:** [https://rivalsreticle.com/crosshair-codes/](https://rivalsreticle.com/crosshair-codes/)
- **Hero Crosshair Presets:** [https://rivalsreticle.com/hero-presets/](https://rivalsreticle.com/hero-presets/)

## Features

- **Crosshair Generator & Live Firing Range (`/`)**: Two-way 13-segment semicolon import code encoder/decoder with real-time reticle geometry preview, firing spread animation, moving targets, and selectable bright/dark/grid/desert backdrops.
- **Crosshair Code Library (`/crosshair-codes/`)**: 18 native-geometry crosshair presets with live canvas previews, one-click code copy, and direct open-in-editor loading.
- **Hero Crosshair Presets (`/hero-presets/`)**: 18 role-grouped presets spanning Duelist, Vanguard, and Strategist archetypes filtered by weapon type.
- **100% Browser-Local**: All code parsing, rendering, and firing-range simulation run locally in your browser. No account or login required.

## Tech Stack

- [Astro 5](https://astro.build/) + [Preact](https://preactjs.com/) + TypeScript
- HTML5 Canvas 2D rendering
- Cloudflare Workers + D1 (optional aggregate telemetry endpoint, configured via `wrangler.example.jsonc`)

## Local Development

```bash
npm install
npm test
npm run dev
```

To build for production:

```bash
npm run build
```

For deployment configuration, copy `wrangler.example.jsonc` to `wrangler.jsonc` and supply your own Cloudflare account and D1 database IDs.

## Ad / Telemetry Defaults

The public repository ships with `src/config/ads.json` disabled (`"enabled": false`). Local runtime overrides belong in gitignored `src/config/ads.local.json`.

## License

Licensed under the [MIT License](./LICENSE).
