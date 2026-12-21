# Velocity X 6.0 · Beyond Limits

[Play in your browser](https://gogikarganesh1-tech.github.io/velocity-x/) · [Release downloads](https://github.com/gogikarganesh1-tech/velocity-x/releases/tag/v6.0.0) · [Changes in 6.0](RELEASE-6.md)

Choose a car in **Garage**, select a circuit, then press **Start race**. The first race starts in Neon Night City. For a lap closer to home, open **World circuits → India → Warangal Heritage Circuit**, choose **Quick race**, and set a sunset sky.

The browser game includes **25 cars, 20 circuits, 21 solo modes**, a five-season career, local records, time-trial ghosts, replays and a free-driving district. Online races and cross-device backups need an optional server.

## Try the new events

| Event | How to play |
| --- | --- |
| Hot pursuit | Evade police for 75 seconds. Close passes raise your wanted level faster. Break contact and use nitro to reduce heat. At 100% heat you are caught. |
| Endurance | Five laps. Press **P** or tap **PIT** during lap 3. **BOX ✓** means you will stop at the next lap line. Press again to cancel. Service takes 2.6–4.3 seconds and repairs damage, replaces tyres and refills fuel and nitro. The race clock keeps running. An empty tank limits speed. |
| Apex Bay | Collect 12 cyan gates in any order across the expanded street grid. Try the overhead camera to plan a route. Traffic density follows Race setup. |
| Daily mission | Check the mission below the circuit list. Finish the objective to earn 750 credits once that day. Daily and weekly finish bonuses are separate. |

## Controls

| Action | Keyboard |
| --- | --- |
| Drive, brake or reverse | W / S or ↑ / ↓ |
| Steer | A / D or ← / → |
| Drift around a bend | Space while steering |
| Nitro | Shift, then tap again in the boost window |
| Manual gears | Q / E |
| Look back, change camera | V / C |
| Request or cancel service | P in Endurance |
| Reset, pause | R / Esc |

On a phone, rotate to landscape. Touch acceleration is automatic by default. Use Settings to switch to a gas button, enable tilt where supported or change graphics. **Auto** aims for 60 FPS by adjusting resolution. **Eco** uses a simpler 2D renderer and an overhead district map. Choose a 3D quality level for the detailed bodywork, full wraps, cockpit and cinematic intro. Actual speed varies by device.

## Offline and saved games

- After the first online load, the service worker stores the core game and default car on supported browsers. Other 3D models are cached as used. Before going offline, choose **Settings → Download all cars** and wait for confirmation. Clearing site data can erase cached files and saves.
- For an offline desktop copy, download **Velocity-X-6-Play.html** from the release and open it in a modern browser. Browser storage for a local file may differ from the hosted game.
- On first use the game reads a compatible local v5 or legacy v1 profile on the same origin. Version 6 uses separate save and ghost keys. Use **Driver profile → Export save** and **Import save** to move progress between browsers or to back it up without a server.

## Run from source

Use Node.js 22 or newer and Python 3. Browser assets and their licenses are included. Run these commands from the project root.

```sh
npm run pages
npm test
npm start
```

Open [localhost on port 8000](http://localhost:8000/). Use **Play-on-phone.cmd** on Windows for a local Wi-Fi preview. The HTTPS Pages site supports features that a LAN HTTP address may lack.

Edit the files in **dist**. Run **npm run pages** after editing to regenerate the service worker and mirror the build to **docs**. The 3D vehicle files use gzip-compressed glTF binary data with a .vxz extension. Regenerate meshes with **python tools/build-cars.py**. To produce the single-file browser edition, put esbuild on PATH and run **python tools/standalone.py**.

## Optional online service

Start the included Node service with **npm run multiplayer**. For local testing, use http://localhost:8787 in Online. Two browsers can choose the same circuit and **Find race** to start a public match. The server ranks two-lap public results by elapsed server time. Private rooms use a six-character code and a manual start. The ranking is for casual play and relies on client-reported positions with basic plausibility checks.

For internet use, host one instance behind HTTPS with persistent storage. Use **PORT** for the listening port, **VX_DATA** for a private writable directory outside the served web files, and **ALLOWED_ORIGINS** for a comma-separated list of browser origins. For the Pages site use https://gogikarganesh1-tech.github.io as the allowed origin. Keep the storage directory private and configure request and storage limits on the host. No public server is bundled with GitHub Pages.

In **Driver profile → Cloud save**, enter a trusted server URL, leave the key blank and select **Back up**. Copy the new private key. On a second device use the same server and key, then **Load backup** and confirm the driver. Backups are manual. A stale device must load the newer revision before uploading changes. Anyone with the key can read or replace the backup. The server stores driver data and ghosts in JSON. Avoid using personal information in a driver name.

See [Packaging](PACKAGING.md) for native build and test instructions.
