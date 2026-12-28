# Index (`com.donsempire.whowhatwherewhen`)

Mobile lead capture and business-card scanner for events and in-person networking.
Scan business cards (via camera or photo library), capture contact details, track
potential revenue and pipeline forecasts, export leads to CSV, and share your own
business payment or invoice link.

## Features

- **On-device lead storage** (`src/lib/leads.ts`): Leads are stored locally on the
  device (`localStorage`, key `wwww-leads-v1`). No account or backend server is
  required. Includes tap-to-email, tap-to-call, CSV export, and confirmed delete.
- **Business card scanning** (`src/components/CardScanner.tsx`, `src/lib/ocr.ts`):
  - Supports both **Take Photo** (rear camera) and **Choose Photo** (photo library)
    so phones and tablets without rear autofocus cameras work cleanly.
  - When a Gemini API key is configured (via build-time `VITE_GEMINI_API_KEY` or
    in-app Settings), scanning uses `gemini-3.8-flash` with `gemini-3.5-flash-lite`
    fallback.
  - Without a key, scanning falls back to on-device OCR (Tesseract.js v5). The
    first scan downloads the ~3 MB English language data from jsDelivr once.
- **Payment link sharing** (`src/components/PaymentShare.tsx`): Enter your own
  HTTPS business payment or invoice URL (Stripe, Square, PayPal, etc.) to email
  or copy for a lead, including a **Copy email text** fallback for tablets without
  an email client.
- **Privacy Policy**: Bundled at `public/privacy-policy.html` and viewable directly
  inside the app under Settings.

## Store & Branding Assets

- Branded Android launcher icons (`android/app/src/main/res/mipmap-*`) and splash
  screens (`android/app/src/main/res/drawable*`).
- Store submission graphics in `store-assets/`:
  - `store-assets/icon-512.png` (512×512 opaque PNG — Google Play, Samsung Galaxy Store, Amazon Appstore)
  - `store-assets/icon-114.png` (114×114 opaque PNG — Amazon Appstore)
  - `store-assets/feature-1024x500.png` (1024×500 opaque PNG — promotional banner)

## Local Build (Web + Android APK & AAB)

### Web build & Capacitor sync

```bash
npm install --no-audit --no-fund
npm run lint
npm run build
npx cap sync android
```

### Signed Release APK & AAB (for Google Play, Amazon Appstore, Samsung Galaxy Store)

Set the release signing environment variables before running Gradle:

```bash
export ANDROID_KEYSTORE_PATH="/absolute/path/to/release.keystore"
export ANDROID_KEYSTORE_PASSWORD="your-keystore-password"
export ANDROID_KEY_ALIAS="your-key-alias"
export ANDROID_KEY_PASSWORD="your-key-password"

cd android
./gradlew assembleRelease bundleRelease --no-daemon
```

Outputs:
- Signed APK (Amazon Appstore / Samsung Galaxy Store / sideload):
  `android/app/build/outputs/apk/release/app-release.apk`
- Signed AAB (Google Play):
  `android/app/build/outputs/bundle/release/app-release.aab`

If the signing environment variables are not set, Gradle still builds cleanly
locally (producing unsigned release outputs or debug outputs via `assembleDebug`
and `bundleDebug`).

## GitHub Actions CI/CD

`.github/workflows/android-build.yml` runs on pushes/PRs to `main` and manual
`workflow_dispatch`:

1. Runs `npm run lint`, `npm run build`, and `npx cap sync android`.
2. If all four repository secrets are configured:
   - `ANDROID_KEYSTORE_BASE64` (base64-encoded `.keystore`/`.jks` file)
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
   it builds and uploads both signed **release** artifacts (`index-release-apk` and
   `index-release-aab`).
3. If signing secrets are not yet configured, it falls back cleanly to building and
   uploading **debug** APK and AAB artifacts (`index-debug-apk` and `index-debug-aab`).
4. Optional secret `VITE_GEMINI_API_KEY` enables built-in Gemini card scanning.
