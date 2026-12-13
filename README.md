# Velocity X 2.0

**[Play Velocity X in your browser](https://gogikarganesh1-tech.github.io/velocity-x/)**

Choose **Start race** for three laps of Neon Night City. For a shorter run, select **Change mode → Quick race**. The game runs in the browser, saves progress on this device, and caches the game after the first successful online load. Existing player profiles and time-trial ghosts carry forward.

![Velocity X 2.0 race hub with promotional artwork](screenshots/hub.webp)

## World tour

Race 13 circuits, including the new Neon Night City, Mountain Highway, Desert Expressway, Coastal Paradise and Snow Valley. Try all eight solo modes from **Modes**. Private multiplayer rooms require the separate room server.

All 15 original cars remain available. Finish in the top three on different career circuits to unlock three tuned Class X editions. Each has its own paint, aero package, performance and upgrade history on an existing chassis. You can preview them in the garage before unlocking.

| Career rounds cleared | Reward |
| --- | --- |
| 1 | Veloce Circuit |
| 3 | Spectra Ice |
| 5 | Zenith Eclipse |

**Driving tips**

- Brake earlier in rain and snow. Steering assist gradually recentres your car when you stop steering. Switch it off in Settings for manual lane control.
- Watch the six-speed gearbox, rev bar and speed together. Listen for the shift and tap nitro again during its timing window.
- Check your best lap on the results screen. Replay shows the local field and traffic from a moving camera, with a rolling recording of about 2½ minutes.
- Use **Auto** for adaptive resolution. **Ultra** adds bloom, radial speed blur and wet-road screen-space reflections on WebGL 2 devices with floating-point render targets. The lighting cycle lasts 150 seconds and can be turned off in Settings.

![In-game 3D starting grid on Neon Night City at Ultra quality](screenshots/neon.webp)

## Play on Android and iPhone

Open the browser game with the link above. On Android, use **Chrome → ⋮ → Add to home screen → Install**. On iPhone or iPad, use **Safari → Share → Add to Home Screen**, then enable **Open as Web App** if offered. Rotate your phone to landscape for racing. The touchscreen buttons support steering and nitro together.

The repository also includes Capacitor projects you can generate from the same game files. Run `npm ci` with Node.js 22 or later, then `npm run mobile:android -- --open` for Android Studio or `npm run mobile:ios -- --open` on a Mac with Xcode. See the [mobile build instructions](PACKAGING.md#export-an-android-or-ios-app-with-capacitor).

## Run on Windows

Extract the ZIP and open PowerShell in the project folder.

```powershell
py -m http.server 8000 --directory dist
```

Open http://localhost:8000 in Chrome or Edge. On macOS or Linux, use `npm start` or `python3 -m http.server 8000 -d dist`. The browser build ships with its dependencies and requires no install or account.

## Controls

| Input | Controls |
| --- | --- |
| Keyboard | W/S or ↑/↓ for throttle and brake/reverse. A/D or ←/→ to steer. Space drifts, Shift boosts, V toggles rear view, C changes camera, R resets and Esc pauses. |
| Touch | Rotate to landscape. Steer with the left thumb and use brake, drift and nitro with the right. Auto-accelerate is enabled initially. Tap the mirror button to look back. |
| Gamepad | Left stick steers, triggers accelerate and brake, A boosts, X drifts, RB toggles rear view, Y changes camera, View resets and Menu pauses. |

![Touch layout in the software renderer at a simulated phone size](screenshots/mobile.webp)

### Time Trial ghost

Choose **Time Trial** and complete two laps. Your fastest run on that circuit is saved on this device. Start another Time Trial on the same circuit to race the translucent purple ghost. The ghost cannot collide with your car.

Tap nitro a second time during the HUD timing window to engage perfect nitro. Start the sequence on a full bar to trigger shockwave. Drifting and slipstreaming restore boost. Angled ramps award barrel rolls, and drifting off a straight ramp initiates a 360.

## Build and verify

- `npm test` exercises lap completion, finish rewards, drift, nitro, stunts, keyboard and multi-pointer input, and the separate multiplayer room service.
- `npm run pages` refreshes the offline cache list and copies `dist/` into the published `docs/` folder. Run it before testing and committing both directories.
- `npm run multiplayer` starts the optional Node room server on port 8787. Connect two browser profiles to the same address and room code.

[PACKAGING.md](PACKAGING.md) covers GitHub Pages, PWA installs, Android and iOS builds with Capacitor, a Windows Electron export, and room-server deployment. The ZIP contains a browser build and packaging instructions. Physical-device testing and native builds require the respective devices and toolchains.

## Source

- `dist/js/` holds the hub, race controller, course data, physics, UI, controls, audio and rendering.
- `dist/assets/` holds original promotional art, car GLBs, and fallback images. `tools/build-cars.py` regenerates car geometry.
- `dist/vendor/` holds local copies and licenses for Three.js, Cannon-es, Inter and Barlow Condensed.
- `server/rooms.mjs` runs private real-player rooms independently of static hosting. It synchronizes client-submitted race poses and finish order. Rooms are in-memory and intended for casual play.
- The recommended renderer uses WebGL 2. The software fallback uses the same course geometry and race simulation and lowers visual detail. Single-player progress and best times are stored on the device.

This build uses procedural scene geometry, adaptive resolution, pooled effects, distance-based car detail, compressed WebP images and generated audio. The WebGL game uses original parametric models and stylised scenery. The promotional artwork in the menu is separate from gameplay. Lower settings use speed streaks. Frame rate depends on the browser, graphics settings and hardware.
