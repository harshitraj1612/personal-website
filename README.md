# profile

Harshit's portfolio with an animated galaxy, interactive Space Atlas, falling letters and a saved starlight theme.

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
- `src/sky.js` runs the homepage sky. The viewer and homepage share the renderer in `public/astronomy/render.js` and orbit settings in `public/astronomy/galaxy.js`.
- `src/main.js` contains the theme transition and section reveal behavior.
- `src/style.css` contains theme and responsive overrides.
- `src/universe.js` loads the 3D viewer and its models on demand.
- `public/astronomy/fall.js` animates letters as their words enter the viewport.
- `build.mjs` bundles the modules into the static `dist/` folder.

Run `node --test test/*.test.js` for the orbit and display resolution checks.
