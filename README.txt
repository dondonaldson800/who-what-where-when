Index — Mobile Lead Capture & Business Card Scanner
Package: com.donsempire.whowhatwherewhen

- Storage: On-device only (localStorage), with CSV export, tap-to-email, tap-to-call,
  and confirmed delete.
- Card scan: Supports both Take Photo and Choose Photo. Uses Gemini (gemini-3.8-flash
  with gemini-3.5-flash-lite fallback) when a key is set (VITE_GEMINI_API_KEY or in-app
  Settings), otherwise on-device OCR (Tesseract.js).
- Payment links: Users configure their own HTTPS business payment/invoice URL (Stripe,
  Square, PayPal, etc.) on-device, with Email link, Copy link, and Copy email text.
- Privacy Policy: Bundled at public/privacy-policy.html and accessible in-app under Settings.
- Store graphics: store-assets/icon-512.png, store-assets/icon-114.png,
  store-assets/feature-1024x500.png.
- Android builds: Run `npm run lint && npm run build && npx cap sync android`, then
  `cd android && ./gradlew assembleRelease bundleRelease` with ANDROID_KEYSTORE_PATH,
  ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, and ANDROID_KEY_PASSWORD set (or use
  .github/workflows/android-build.yml with ANDROID_KEYSTORE_BASE64 and signing secrets).
