# Shahid Firdous · Portfolio

Live: https://shahid-firdous.vercel.app

Personal portfolio built with Astro, TypeScript, Three.js, GSAP and Lenis. Monochrome halftone style: the home page draws my portrait as a dot screen inside a wireframe box, and the inner pages sit next to a halftone "room" with a flat / volumetric view switch.

## Run it

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/
```

Needs Node 22.12 or newer.

## Where things are

- `src/data/content.ts`: all text, projects, links and skills. Anything still marked `TODO` is missing content.
- `src/scripts/stage.ts`: the WebGL scene (halftone portrait, room, page transitions).
- `src/scripts/volume.ts`: volumetric mode.
- `src/scripts/motion.ts`: preloader, smooth scroll and text animations.
- `src/components/HireForm.astro`: the hire form. Set `hire.endpoint` in `content.ts` to a Formspree URL to make it send.
- `public/projects/`: project screenshots.
