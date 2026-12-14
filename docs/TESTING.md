# Evaluation and acceptance

Run `npm test` to compile the core packages and run the 16 Node tests. Six engine tests cover reference and concept retrieval, related passages, insufficient evidence, citation allowlists, learning history, and unsafe media URL rejection. Four fixture-package tests cover reproducible builds, chapter 13 mapping, malformed input, and saved package validation. Six SQLite tests cover offline retrieval after reopen, migration, edition isolation, rollback, invalid input, and the reader's repeatable fixture seed, catalog, and related links. See the [pipeline commands](../pipelines/gitaviswa/README.md#import-and-query-sqlite) for manual build and query checks.

## Mobile SQLite reader smoke test

1. Install the [signed Android test APK](../README.md#build-an-android-apk-for-device-testing) as an update. Turn on airplane mode and turn off Wi-Fi before launching Satsang.
2. Open Library and check Chapters 2 and 6. Open BG 2.47 and check the separate Sanskrit and study gloss attribution. Follow the related link to BG 2.48. A screen reader should announce “Open related verse BG 2.48.”
3. Search Explore for `BG 2.47` and `equanimity`. Expect BG 2.47 and BG 2.48, respectively. Check that an absent term displays the no-evidence message.
4. Open BG 6.35, fully close the app, and reopen it offline. Check that Continue learning opens BG 6.35 and that an existing bookmark still appears in My Journey.

## Pilot gates

Required before pilot: dependency and type checks; physical Android and iPhone/iPad tests; airplane mode reading/search; restart persistence; accessibility font size/VoiceOver/TalkBack; valid and invalid media links; session timezone; RLS adversarial tests for cross-tenant reads/writes and revocation; sync retries, tombstones, version conflicts; package hash, rollback, license and chapter numbering checks. Validate all released text against its edition. Model evaluation: retrieval recall on curated questions, exact quotation validity, citation precision/coverage, unsupported claims, abstention, plurality and human agency; human adjudication of philosophical boundaries. Test prompt injection in community content. Inspect memory, latency and battery on target devices; choose thresholds after measurement. Block release on privacy leaks, fabricated scripture, unauthorized data or severe accessibility failures. Record version, device, tests and known failures. CI is intentionally deferred until lockfile available.
