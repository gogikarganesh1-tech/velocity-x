# Velocity X

**[Play Velocity X in your browser](https://gogikarganesh1-tech.github.io/velocity-x/)**

Velocity X is an original browser arcade racer. Drive any of 15 vehicles across all eight circuits from your first launch, race AI opponents, tune cars in the garage, and progress through an eight-round championship.


Open **Modes** to select any of the eight solo modes immediately. **Multiplayer** is available from the same screen and requires a room server.

## Play on Android and iPhone

Open the browser game with the link above. On Android, use **Chrome → ⋮ → Add to home screen → Install**. On iPhone or iPad, use **Safari → Share → Add to Home Screen**, then enable **Open as Web App** if offered. Rotate your phone to landscape for racing. The touchscreen buttons support steering and nitro together.

The repository also includes Capacitor projects you can generate from the same game files. Run `npm ci` with Node.js 22 or later, then `npm run mobile:android -- --open` for Android Studio or `npm run mobile:ios -- --open` on a Mac with Xcode. See the [mobile build instructions](PACKAGING.md#export-an-android-or-ios-app-with-capacitor).

## Run on Windows

Extract the ZIP and open PowerShell in the project folder.

```powershell
py -m http.server 8000 --directory dist
```

Open http://localhost:8000 in Chrome or Edge. On macOS or Linux, use `npm start` or `python3 -m http.server 8000 -d dist`. The browser build ships with its dependencies and requires no install or account.

Choose **Start race** on Tokyo Afterdark. For a shorter first event, select **Classic race**, then **Quick race**.

| Input | Controls |
| --- | --- |
| Keyboard | W/S or ↑/↓ for throttle and brake/reverse. A/D or ←/→ to steer. Space drifts, Shift boosts, C changes camera, R resets and Esc pauses. |
| Touch | Rotate to landscape. Steer with the left thumb and use brake, drift and nitro with the right. Auto-accelerate is enabled initially. |
| Gamepad | Left stick steers, triggers accelerate and brake, A boosts, X drifts, Y changes camera, View resets and Menu pauses. |

### Time Trial ghost

Choose **Time Trial** and complete two laps. Your fastest run on that circuit is saved on this device. Start another Time Trial on the same circuit to race the translucent purple ghost. The ghost cannot collide with your car.

Tap nitro a second time during the HUD timing window to engage perfect nitro. Start the sequence on a full bar to trigger shockwave. Drifting and slipstreaming restore boost. Angled ramps award barrel rolls, and drifting off a straight ramp initiates a 360.

## Build and verify

- `npm test` exercises lap completion, finish rewards, drift, nitro, stunts, keyboard and multi-pointer input, and the separate multiplayer room service.
- `npm run cache` refreshes the versioned offline asset list after changes to `dist/`.
- `npm run multiplayer` starts the optional Node room server on port 8787. Connect two browser profiles to the same address and room code.

[PACKAGING.md](PACKAGING.md) covers GitHub Pages, PWA installs, Android and iOS builds with Capacitor, a Windows Electron export, and room-server deployment. The ZIP contains a browser build and packaging instructions. Physical-device testing and native builds require the respective devices and toolchains.

## Source

- `dist/js/` holds the hub, race controller, course data, physics, UI, controls, audio and rendering.
- `dist/assets/` holds original promotional art, car GLBs, and fallback images. `tools/build-cars.py` regenerates car geometry.
- `dist/vendor/` holds local copies and licenses for Three.js, Cannon-es, Inter and Barlow Condensed.
- `server/rooms.mjs` runs private real-player rooms independently of static hosting. It synchronizes client-submitted race poses and finish order. Rooms are in-memory and intended for casual play.
- The recommended renderer uses WebGL 2. The software fallback uses the same course geometry and race simulation and lowers visual detail. Single-player progress and best times are stored on the device.

This build uses procedural scene geometry, adaptive resolution, pooled effects, distance-based car detail, compressed WebP images and generated audio. The speed effect simulates motion streaks. Frame rate depends on the browser, graphics settings and hardware.
