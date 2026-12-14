# Evaluation and acceptance

Run `npm test` to compile the core packages and run the 22 Node tests. Six engine tests cover reference and concept retrieval, related passages, insufficient evidence, citation allowlists, learning history, and unsafe media URL rejection. Four fixture-package tests cover reproducible builds, chapter 13 mapping, malformed input, and saved package validation. Six scripture SQLite tests cover offline retrieval after reopen, migration, edition isolation, rollback, invalid input, and the reader's repeatable fixture seed, catalog, and related links. Three learning activity tests cover legacy records, export contents, history reset across reopen, and a rejected SQLite deletion. Three daily verse tests cover local midnight, daylight-saving transitions, and rotation. See the [pipeline commands](../pipelines/gitaviswa/README.md#import-and-query-sqlite) for manual build and query checks.

## Mobile SQLite reader smoke test

1. Install the [signed Android test APK](../README.md#build-an-android-apk-for-device-testing) as an update. Turn on airplane mode and turn off Wi-Fi before launching Satsang.
2. Open Library and check Chapters 2 and 6. Open BG 2.47 and check the separate Sanskrit and study gloss attribution. Follow the related link to BG 2.48. A screen reader should announce “Open related verse BG 2.48.”
3. Search Explore for `BG 2.47` and `equanimity`. Expect BG 2.47 and BG 2.48, respectively. Check that an absent term displays the no-evidence message.
4. Open BG 6.35, fully close the app, and reopen it offline. Check that Continue learning opens BG 6.35 and that an existing bookmark still appears in My Journey.

## My Journey activity controls

Use disposable study activity for the reset check. Install the Android test build as an update and run in airplane mode with Wi-Fi off.

1. Bookmark BG 2.47 and open BG 6.35. In **My Journey → Learning activity**, tap **Export learning activity**. Save `satsang-learning-activity.json` to a local destination in the system chooser. Open it and check `version: 1`, BG 2.47's ID under `bookmarks`, and BG 6.35's ID first under `readingHistory`. The only data fields are the bookmark and history ID lists.
2. Tap **Clear reading history**, then **Cancel**. Check that Recently explored and Continue learning still show BG 6.35.
3. Reopen the confirmation and tap **Clear history**. Restart the app offline. Recently explored should be empty, Home should offer **Start with BG 2.47**, and BG 2.47 should still be bookmarked. A fresh export should contain an empty `readingHistory` list.
4. Check the share sheet and confirmation with TalkBack and VoiceOver. Use an iPad to check the share sheet presentation on a tablet.

## Daily verse and offline practice

1. Launch in airplane mode with Wi-Fi off. On Home, note the citation under **Today's shloka** and tap **Practice** for that verse. The practice screen should identify the same verse and start with the Sanskrit hidden.
2. Tap **Reveal Sanskrit** and compare the text and attribution to the Library entry. **Hide Sanskrit** should remove the text from the screen and accessibility tree. **Back to verse**, or Android's system Back gesture, should return to the same Library entry.
3. From the Library entry, tap **Practice from memory**. The Sanskrit should start hidden again. Exit, then check that My Journey has a single recent entry for that passage and keeps the existing bookmark state.
4. Check that the daily citation stays the same across app restarts on the same date. At local midnight, check that the open Home screen advances one verse. On another date change, return from the background and verify the Home citation refreshes. Check reveal and return with TalkBack and VoiceOver.

## Pilot gates

Required before pilot: dependency and type checks; physical Android and iPhone/iPad tests; airplane mode reading/search; restart persistence; accessibility font size/VoiceOver/TalkBack; valid and invalid media links; session timezone; RLS adversarial tests for cross-tenant reads/writes and revocation; sync retries, tombstones, version conflicts; package hash, rollback, license and chapter numbering checks. Validate all released text against its edition. Model evaluation: retrieval recall on curated questions, exact quotation validity, citation precision/coverage, unsupported claims, abstention, plurality and human agency; human adjudication of philosophical boundaries. Test prompt injection in community content. Inspect memory, latency and battery on target devices; choose thresholds after measurement. Block release on privacy leaks, fabricated scripture, unauthorized data or severe accessibility failures. Record version, device, tests and known failures. CI is intentionally deferred until lockfile available.
