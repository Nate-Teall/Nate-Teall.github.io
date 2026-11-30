# The Gilbert-Johnson-Keerthi (GJK) Algorithm

CSCI 716 project: a write-up of the GJK collision detection algorithm with an interactive 3D demo.
The site is plain static files, so it can be hosted directly on GitHub Pages.

## Running the site locally

```
python -m http.server 8000
```

Then open <http://localhost:8000>. The 3D demo loads Three.js from a CDN, so you need an internet connection.

## Building

The demo is written in TypeScript in `src/` and compiled to `compiled/`. The compiled files are committed so the site works without a build step.

```
npm install
npm run build
```

## Project layout

| Path | What it is |
| --- | --- |
| `index.html` | The whole site: Description, 2D Demo, and 3D Demo tabs |
| `src/gjk.ts` | GJK as a generator that yields one `GJKStep` per step (2D and 3D) |
| `src/session.ts` | Is one session of a demo that hold the run history as well |
| `src/shapes.ts` | Placeable shapes and the presets |
| `src/scene.ts` | The interface scenes implement |
| `src/scene3d.ts` | The Three.js 3D scene |
| `src/app.ts` | Tabs and controls for 3D |
| `compiled/` | Compiled JavaScript (generated, committed) |
| `second_impl/` | Python implementation (2D) with sample inputs in `second_impl/tests/` |
| `python_impl/` | First Python implementation |
| `img/` | Images for the write-up |
