# Ultimate Battle Arena

A local arcade fighting game built with HTML5 Canvas, CSS, and vanilla JavaScript ES modules. The original fighters Nova and Onyx have distinct outfits, palettes, portraits, and animated fight poses drawn in Canvas. No external assets or network access are required.

## Run locally

Open `index.html` using VS Code Live Server, or run `python -m http.server 8000` in this folder and visit `http://localhost:8000`.

## Controls

Player 1: A/D move, W jump, S block, F punch, G kick, R special (50 energy).

Player 2: Left/Right move, Up jump, Down block, K punch, L kick, O special (50 energy).

On touch screens, use the on-screen buttons. Press attacks separately to chain combos. Blocking reduces damage. Win two rounds; the timer awards the round to the fighter with more health.

## Settings

Music and combat sounds are synthesized locally with Web Audio. Settings include music, sound effects, visual effects, control hints, volume, and three AI difficulty levels. Browsers may require the first button press before audio can start.

## Project files

- `js/game.js`: game loop, rounds, timer, arena, and HUD
- `js/fighter.js`: movement, combat states, and character rendering
- `js/combat.js`: attack windows and hit detection
- `js/controls.js`: keyboard input
- `js/characters.js`: Nova and Onyx designs
- `js/audio.js`: generated combat sounds and music
- `js/main.js`: menus, settings, and match setup
