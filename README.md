# profile

A responsive personal introduction site with a symbol rose, falling stars, a reversible symbol portrait scatter, and a saved theme toggle.

## Live site

[harshit-profileone.vercel.app](https://harshit-profileone.vercel.app/)

## Install and build

```sh
pnpm install
pnpm build
```

The static deployment output is written to `dist/`. Deploy that folder to the existing Vercel project.

## Source layout

- `index.html` contains the portfolio content and contact links.
- `src/background.js` draws the symbol rose and falling stars on the shared canvas.
- `src/main.js` contains the portrait scatter, theme transition, and section reveal behavior.
- `src/style.css` contains theme and responsive overrides.
- `public/symbol-portrait.webp` is the transparent portrait used in the Hero.
- `build.mjs` bundles the modules into the static `dist/` folder.
