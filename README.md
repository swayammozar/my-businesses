# My businesses

A 3D morning screen for keeping track of OutClip, Just Crabs, Jack Solves and FL Enterprise.

**Open it here:** https://swayammozar.github.io/my-businesses/

Ticks, edits and new steps are kept on the device you use. `tasks.json` holds the tasks that come with the board: change it, rebuild and push, and the changes arrive the next time the board is opened. Anything done on the device is left alone.

- `src/` is the page: `stage.js` is the 3D scene, `main.js` the lists and buttons, `local.js` the saving, `style.css` the look.
- `docs/` is the finished page that GitHub serves.
- `npm install`, then `node build.mjs`, rebuilds it after a change.
- `node pack.mjs` is only needed when a model, the crab film or the reel changes. It reads them from the neighbouring project folders.
