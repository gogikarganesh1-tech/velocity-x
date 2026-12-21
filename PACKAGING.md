# Packaging and verification

The website uses **docs** on **main** with relative URLs. **dist** is the source for both the web app and Capacitor. The release workflow runs the Node tests before publishing the v6.0.0 browser downloads. Each native job attaches its own test build if it succeeds.

## Native builds

Install Node 22 or newer and run **npm ci** and **npm run pages** in a fresh checkout. The pinned Capacitor tools generate the native projects. Signing credentials and generated platform directories stay out of Git.

- **Android** uses JDK 21 and Android SDK 36. Run **npm run mobile:android**, then **cd android** and **./gradlew assembleDebug** (Windows uses **gradlew.bat assembleDebug**). The APK is under app/build/outputs/apk/debug. The debug signature is for testing only.
- **iOS** requires macOS and Xcode. Run **npm run mobile:ios -- --open**. Select a simulator or configure an Apple development team for a physical device. The CI simulator ZIP is an unsigned simulator app. A signed iPhone or App Store distribution requires the owner's signing setup.

## Checks

- Run **npm test** after generating Pages. The suite covers race logic, progression, model integrity, track rendering data, offline manifest parity, room matching and backup conflicts.
- With Python Playwright and Chromium installed, run **python tools/standalone.py** with esbuild on PATH, then **python tools/eco-lap.py**. Set VX_CHROMIUM to an existing Chromium binary if necessary. This opens the offline build in an emulated 844 × 390 touch viewport. Frame timing is specific to the browser and test host.
- **python tools/graphics.py benchmark --swiftshader** exercises WebGL with software rendering. Run **python tools/graphics.py tracks --swiftshader** for circuit captures. The fleet command regenerates car thumbnails, so run it only when replacing those assets.
- Before a store submission, check heat, battery, steering permissions, simultaneous touch, audio interruptions, offline relaunch and save restoration on real devices.
