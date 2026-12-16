# My businesses

A 3D morning screen for keeping track of OutClip, Just Crabs, Jack Solves and FL Enterprise.

**Open it here:** https://claude.ai/artifact/2uE69U5jLS2HecZxGSBERC (private, sign in to Claude first)

The tasks are saved on that page, not in this repository.

- `src/` is the page: `stage.js` is the 3D scene, `main.js` the lists and buttons, `style.css` the look.
- `out/` is the finished page.
- `npm install`, then `node build.mjs`, rebuilds `out/` after a change.
- `node pack.mjs` is only needed when a model, the crab film or the reel changes. It reads them from the neighbouring project folders.
