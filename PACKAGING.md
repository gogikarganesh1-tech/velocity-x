# Run and package Velocity X

The browser game lives in `dist/`. It includes the graphics and physics engines, cars, circuits, fonts, artwork and sound code. The optional multiplayer server runs in a separate process.

## Play locally on Windows

Extract the complete project, open PowerShell in the directory containing `dist`, and run the following command with Python 3 installed.

```powershell
py -m http.server 8000 --directory dist
```

Open `http://localhost:8000/` in Chrome or Edge. Keep PowerShell open while racing. Serving the game over HTTP allows its ES modules and assets to load.

## Publish on GitHub Pages

1. Create a public GitHub repository for your project. Create a `docs` folder in it. Copy the **contents** of `dist` into `docs`, preserving all filenames and subdirectories. Check that `docs/index.html`, `docs/assets`, the manifest and the service worker are present. Include an empty `docs/.nojekyll` file for plain static publishing.
2. Commit and push. Open **Settings → Pages → Build and deployment**. Select **Deploy from a branch**, choose your branch and **/docs**, then save.
3. Open the Pages URL GitHub displays. For a project repository it usually looks like `https://YOUR-ACCOUNT.github.io/YOUR-REPOSITORY/`. Keep the trailing slash and the game's relative asset URLs so the service worker, fonts and models load under that repository.
4. After editing `dist`, run `npm run pages` and `npm test`. Publish both `dist` and `docs` in the same commit.

[GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Install the web app and verify offline racing

| Device | Installation |
| --- | --- |
| iPhone or iPad | Open the HTTPS game URL in Safari. Choose **Share → Add to Home Screen**, enable **Open as Web App** if offered, and tap **Add**. |
| Android phone or tablet | In Chrome, open the game and choose **⋮ → Add to home screen → Install** when offered. |
| Windows | In Chrome, use the install icon in the address bar or **⋮ → Cast, save and share → Install page as app**. |

Launch the installed app online once and give its offline downloads time to finish. Close it, disconnect, launch it again, and complete a single-player race. Rotate a phone or tablet to landscape. Clearing site storage removes the cache and local progress. Returning to the game online restores the cached game files.

[Apple web app installation](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios) · [Chrome on Android](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid) · [Chrome on desktop](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DDesktop) · [Service worker lifecycle](https://developer.chrome.com/docs/workbox/service-worker-lifecycle)

## Export an Android or iOS app with Capacitor

The repository includes a pinned Capacitor configuration that bundles `dist/` into both native apps. Install Node.js 22 or newer. Android builds use Android Studio. iOS builds require a Mac with Xcode.

From the project root, run `npm ci`. Then run the command for your platform:

| Platform | Command |
| --- | --- |
| Android | `npm run mobile:android -- --open` |
| iOS | `npm run mobile:ios -- --open` |

The command creates the platform project on first run and syncs the game on later runs. It opens Android Studio or Xcode when you pass `--open`.

- **Android.** Select an emulator or connected Android phone in Android Studio and press **Run**. To distribute, choose **Build → Generate Signed Bundle / APK**. Use APK for direct installation or Android App Bundle for Google Play.
- **iOS.** Select a simulator or connected iPhone or iPad in Xcode and press **Run**. For an iPhone build, select your signing team. Set orientation preferences in the app target. Use **Product → Archive** to prepare a signed distribution build.
- The default app ID is `com.gogikarganesh.velocityx`. Set your distribution identifier in `capacitor.config.json` before generating platform projects. Git ignores generated platform folders. Keep them locally if you customize the native project.
- Re-run the platform command after editing `dist/`. On a physical device, verify landscape, offline play, steering and nitro together, sound, and pause/resume.

[Capacitor v8 development environment](https://capacitorjs.com/docs/v8/getting-started/environment-setup) · [Android signing](https://developer.android.com/studio/publish/app-signing) · [Xcode distribution](https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases/)

## Export a portable Windows executable

Create an empty `velocity-desktop` folder on Windows and copy `dist` into it. Open PowerShell there.

```powershell
npm init -y
npm install --save-dev electron @electron/packager
npm pkg set main=main.cjs
```

Create `main.cjs` in this folder. Its custom URL scheme gives bundled modules, models and fonts a stable local origin.

```js
const { app, BrowserWindow, protocol, net } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

protocol.registerSchemesAsPrivileged([{
  scheme: 'velocity',
  privileges: { standard: true, secure: true, supportFetchAPI: true }
}]);

let window;
app.whenReady().then(() => {
  const root = path.join(__dirname, 'dist');
  protocol.handle('velocity', request => {
    const url = new URL(request.url);
    const name = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(root, name);
    if (url.host !== 'game' || !file.startsWith(root + path.sep)) {
      return new Response('Unavailable', { status: 404 });
    }
    return net.fetch(pathToFileURL(file).href);
  });
  window = new BrowserWindow({
    width: 1280, height: 800,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  window.loadURL('velocity://game/index.html');
});
app.on('window-all-closed', () => app.quit());
```

Run `npx electron .` to test the desktop wrapper. Exit it and package the game.

```powershell
npx @electron/packager . VelocityX --platform=win32 --arch=x64 --out=../velocity-builds
```

Launch `../velocity-builds/VelocityX-win32-x64/VelocityX.exe`. Distribute the entire `VelocityX-win32-x64` folder in a ZIP, including its runtime and resources. For Windows ARM use `--arch=arm64`. Test the exported executable offline on a target machine.

[Electron custom protocols](https://www.electronjs.org/docs/latest/api/protocol) · [Electron Packager](https://github.com/electron/packager)

## Run a separate multiplayer service

Keep `dist/js/course-data.js` alongside the server in its repository layout so that room hosts can select every track. Run `npm run multiplayer` from the project root, or run `node server/rooms.mjs` directly. The default port is 8787. For a single-computer test, open the game in two browser profiles and enter `http://localhost:8787` in their multiplayer connection settings. Have the host create a room, the second driver join with its code, and the host start the race.

For two physical devices, each player needs a room-server address reachable from their own device. For a game published on HTTPS, serve the room backend over HTTPS too. GitHub Pages hosts the browser files. Keep the backend process on a separate Node-capable host. When configuring allowed browser origins, the origin of `https://alex.github.io/velocity-x/` is `https://alex.github.io`. Offline and AI events run on the player's device.
