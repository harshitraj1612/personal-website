# profile

A responsive personal introduction site with a scroll-reactive seven-point flower, GSAP motion, and a reversible portrait tile transition.

## Live site

[harshit-profileone.vercel.app](https://harshit-profileone.vercel.app/)

## Install and build

```sh
pnpm install
pnpm build
```

The static deployment output is written to `dist/`. Deploy that folder to the existing Vercel project.

## Source layout

- `index.html` contains the portfolio content and existing contact links.
- `src/flower.js` contains the canvas mandala and its settings object.
- `src/main.js` contains GSAP scroll, portrait tile, cursor, and page motion.
- `src/style.css` contains the violet and magenta visual treatment and responsive states.
- `build.mjs` bundles the modules into the static `dist/` folder.
