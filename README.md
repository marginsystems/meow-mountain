# Meow Mountain — Arcade Edition (Open Web Arcade Restoration)

A polished fork of João Lopes's charming 2025 [js13kGames](https://js13kgames.com/) spirit-cat action adventure ([lopis/meow-mountain](https://github.com/lopis/meow-mountain)), restored and hosted for [Open Web Arcade](https://openwebarcade.com/games/meow-mountain) in December 2026 by **Marat Arguinbaev (`marginsystems`)** and **Google Gemini 4 Neon**.

### What's New in the Arcade Edition
- **True Full-Viewport Pixel-Art Stage:** Dynamically matches any landscape or portrait aspect ratio (`1600×900` on 16:9) edge-to-edge with crisp `image-rendering: pixelated` scaling and zero sidebars or letterboxing.
- **Standalone Offline-Safe Build & Sandbox Audio:** Removed external analytics, fixed the broken production asset bundle, and inlined the Ravel *Boléro* `AudioWorklet` synthesizer as a Blob module so music and SFX work cleanly inside strict opaque-origin sandboxes with zero external network requests.
- **Gameplay, Replay & Combat Fixes:** Fixed the double timer-tick bug, cleaned up event/timer/story/action state resets on restart, fixed spirit double-death and fade-out bugs, added map bounds guards, tightened melee scratch responsiveness, and added tactile screen shake, damage vignette, and floating score popups.
- **Native Pixel-Art HUD, Minimap Beacons & Pause Menu:** Added a native 6×6 pixel-font **SCORE** & **ALTARS (X/6)** panel, pulsing altar and obelisk beacons on the minimap, a native pixel-art **PAUSED** overlay (`P` / `Esc`), global **Mute (`M`)**, **Quick Restart (`R`)**, **Fullscreen (`F`)**, click/Space/Enter dialog advancement, arrow/space scroll prevention, and coarse-pointer mobile touch controls.
- **First-Minute Leaderboard Scoring:** Live arcade scoring for exorcising spirits, Cornered Cat pentagram blasts, clearing brush, restoring cat altars, and victory stealth/vitality bonuses wired directly to `window.OWA.score()` (plus a `speedrun` timer board on victory).

### Attribution & Licences
- **Original Game & Code:** [João Lopes (`lopis`)](https://github.com/lopis/meow-mountain) — **MIT License** (built on [Rob Louie's js13k TypeScript starter](https://github.com/roblouie/js13k-typescript-starter), MIT).
- **Grass Tileset (`Grass+`):** [SciGho](https://ninjikin.itch.io/grass) — **CC-BY 4.0**.
- **Tree Sprites (`16x16 Puny World` / `PunyTrees`):** [Shade](https://merchant-shade.itch.io/16x16-puny-world) / [Crossing Lears](https://crossinglears.itch.io/puny-trees) — **CC0 (Public Domain)**.
- **Cat Animations (`Cat 16x16`):** [Bow.Pixel](https://bowpixel.itch.io/cat-anim-16x16-black) — used with author's open permission.
- **Music (`Boléro`, M. 81):** Maurice Ravel (1928) — **Public Domain**.

---

## Original README — Meow Mountain

The spirit cat, protector of the valley and guardian of Meow Mountain, took a slightly too long nap. In that time, the valley fell into disarray - the protective barrier keeping evil spirits at bay has collapsed, and the weary villagers have stopped worshiping their feline protector. Can you restore peace to Whisker’s Valley?

## Development

```sh
yarn        # install dependencies
yarn dev    # run development server
yarn build  # build for production
yarn serve  # start local production build server

node tools/icon-manifest.js   # Generate sprite strings
node tools/music.js           # Generate music string
```

## Assets

These assets were used and modified in this game.

<https://ninjikin.itch.io/grass?download>
<https://bowpixel.itch.io/cat-anim-16x16-black>
<https://crossinglears.itch.io/puny-trees>

## Music Credits

[Maurice Ravel - Bolero M. 81](https://onlinesequencer.net/1561249)

## Useful tools

<https://tiusic.com/os_proto.html> - Convert onlinesequence.net `.sequence` files to plain text, to more easily parse them and use them in games.

## Other inspiration

These were not used per se, but were used as inspiration, or I just want to save them for later.

<https://incompetech.com/music/royalty-free/music.html>

<https://www.hooktheory.com/theorytab/view/kevin-macleod/nightmare-machine>

[Magic Escape Room Kevin MacLeod (incompetech.com)](https://incompetech.com/wordpress/2022/11/magic-escape-room/)

<https://bdragon1727.itch.io/free-smoke-fx-pixel-2>

<https://bragorn.itch.io/pixel-cat-animation-set>
