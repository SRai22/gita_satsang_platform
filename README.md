# Gita Satsang Platform

Private-by-default, offline-first, inquiry-centered learning and Satsang community application. Android, iOS and iPadOS are the intended clients. Start with the Bhagavad Gita; future modules include the Upanishads and Vedic Saṃhitās.

## Status: Phase 0 starter, not a release

Three illustrative Sanskrit verses, newly authored study glosses (not published translations), deterministic search and concept links, a five-tab mobile shell, local bookmarks/history and user-entered Zoom/YouTube links. No live community backend or local LLM yet. Content review and redistribution clearance remain release gates. A clean install from the lockfile, six core tests, the Expo dependency check, mobile typecheck, and a signed Android test APK build passed. On a Redmi Note 9S running Android 12, the user confirmed offline launch, reading, search, bookmarks, and resume after restart.

## Start locally

Use Node.js 22.13+ (22 LTS recommended), npm and the Expo-supported Android/iOS development environment. The starter pins Expo SDK 54 as a provisional known compatibility baseline, not the newest SDK; assess the current stable SDK and runtime compatibility before production. On Linux, Android emulator/device is the immediate target; iOS native builds require macOS/Xcode or an appropriate remote build service.

Run the following from the repository root.

```bash
npm ci
npm test
npm run typecheck:mobile
cd apps/mobile
npx expo install --check
npx expo start --android
```

Use a compatible Expo Go version or a development build. Expo Prebuild generates the Git-ignored native project directories from the app configuration. If `expo install --check` reports a mismatch, review and align using `npx expo install --fix`, then rerun tests. On macOS `npm run ios` from the root launches the iOS workflow.

## Build an Android APK for device testing

Install SDK Platform 36, Build Tools 36.0.0, NDK 27.1.12297006, and Platform-Tools. Point `ANDROID_HOME` to the SDK directory or set `sdk.dir` in the generated `apps/mobile/android/local.properties`. Gradle can download additional required SDK components after license acceptance.

From the repository root, after `npm ci`, run the following. Run Prebuild only if the `android` directory has yet to be generated.

```bash
cd apps/mobile
npx expo prebuild --platform android
cd android
./gradlew :app:assembleRelease
```

The test APK is `apps/mobile/android/app/build/outputs/apk/release/app-release.apk`. It uses the template's Android debug key and includes the JavaScript bundle. To install it with USB debugging enabled, run `adb install -r app/build/outputs/apk/release/app-release.apk` from `apps/mobile/android`.

## Repository map
- `apps/mobile`: Expo app scaffold and local persistence adapter.
- `packages/shared-types`: initial domain contracts.
- `packages/knowledge-engine`: fixture corpus, deterministic lookup, citation checks, and the SQLite schema and search store.
- `packages/media-engine`: meeting/video URL validation.
- `pipelines/gitaviswa`: pinned source inventory, offline fixture builder, package validation, and SQLite import and query commands.
- `backend/supabase`: planned backend design; no deployed service.
- `docs`: product and engineering specification; `AGENTS.md`: coding-agent rules.
- `tests`: dependency-free core tests after TypeScript compile.

## Next task
Read `AGENTS.md` and the [implementation plan](docs/IMPLEMENTATION_PLAN.md). Connect the mobile reader to the verified SQLite store and validate it on a device. The [GitaViśva pipeline](pipelines/gitaviswa/README.md) documents how to build and query the prototype database and which rights must be verified for a full-corpus import.
