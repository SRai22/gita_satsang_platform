# Gita Satsang Platform

Private-by-default, offline-first, inquiry-centered learning and Satsang community application. Android, iOS and iPadOS are the intended clients. Start with the Bhagavad Gita; future modules include the Upanishads and Vedic Saṃhitās.

## Status: Phase 0 starter, not a release

The mobile reader uses a local SQLite database for three sample Sanskrit verses, editorial study glosses, full-text search, and related passages. Explore shows attributed matches, links based on shared concepts, and an open study question. Today's shloka follows the device's calendar. Home and Library offer offline recall practice that lets users reveal the Sanskrit when ready. My Journey offers a three-verse guided study, a private journal with encrypted on-device entries, and controls to export bookmarks and study history or clear reading history. Content review and redistribution clearance remain release gates.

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

Use a compatible Expo Go version or a development build. The private journal requires a development or release build with its local native module. Expo Prebuild generates the Git-ignored native project directories from the app configuration. If `expo install --check` reports a mismatch, review and align using `npx expo install --fix`, then rerun tests. On macOS `npm run ios` from the root launches the iOS workflow.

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
- `apps/mobile`: Expo app, SQLite reader adapter, and local learning activity storage.
- `packages/shared-types`: initial domain contracts.
- `packages/knowledge-engine`: fixture corpus, deterministic lookup, citation checks, and the SQLite schema and search store.
- `packages/learning-engine`: local bookmarks, reading history, guided study progress, and the learning activity export format.
- `packages/journal-engine`: private entry validation and editing. The native storage module is in `apps/mobile/modules/private-journal`.
- `packages/media-engine`: meeting/video URL validation.
- `pipelines/gitaviswa`: pinned source inventory, offline fixture builder, package validation, and SQLite import and query commands.
- `benchmarks/local-model`: fixed study cases, SQLite baseline, and local model measurements.
- `backend/supabase`: private-group database migration and [local access tests](backend/supabase/README.md).
- `docs`: product and engineering specification; `AGENTS.md`: coding-agent rules.
- `tests`: dependency-free core tests after TypeScript compile.

## Next task
Read `AGENTS.md` and the [implementation plan](docs/IMPLEMENTATION_PLAN.md). The [Explore evidence smoke test](docs/TESTING.md#explore-study-evidence) covers offline evidence and related links. The source and edition checks for the 18-chapter reader are recorded in the [GitaViśva pipeline inventory](pipelines/gitaviswa/README.md).
