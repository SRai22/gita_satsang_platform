# Evaluation and acceptance

Run `npm test` to compile the core packages and run the 37 Node tests. Six engine tests cover reference and concept retrieval, related passages, insufficient evidence, citation allowlists, learning history, and unsafe media URL rejection. Four fixture-package tests cover reproducible builds, chapter 13 mapping, malformed input, and saved package validation. Six scripture SQLite tests cover offline retrieval after reopen, migration, edition isolation, rollback, invalid input, and the reader's repeatable fixture seed, catalog, and related links. Six learning tests cover legacy records, export and reset scope, guided verse order, resume and completion, and rejected SQLite writes. Three daily verse tests cover local midnight, daylight-saving transitions, and rotation. Three private journal tests cover entry changes, storage failure, and isolation from the learning export and evidence packet. Four benchmark tests cover fixture-only prompts, response checks, SQLite baseline integrity, and streamed timings. Five study evidence tests cover provenance, missing references, graph bounds, field isolation, and citation and quotation checks. See the [SQLite pipeline](../pipelines/gitaviswa/README.md#import-and-query-sqlite) and [local model benchmark](../benchmarks/local-model/README.md) for manual runs.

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

## Guided study journey

1. Install the Android test APK as an update, then turn on airplane mode and turn off Wi-Fi. Open **My Journey → Start guided study**. Check BG 2.47, separate Sanskrit and study gloss attribution, and a study question.
2. Tap **Next verse** to open BG 2.48, then **Previous verse** to return to BG 2.47. Move to BG 2.48 again. Use **Back to My Journey** or Android Back, then fully close the app and reopen it offline. **Resume guided study** should open BG 2.48 and its question.
3. Advance to BG 6.35 and tap **Finish journey**. After restarting, **Review guided study** should open the completion view. **Study again** should return to BG 2.47.
4. Check the verse headings and the navigation controls with a screen reader. Verify existing bookmarks and the reading history list after returning to My Journey.

## Private journal

1. Install a native Android test APK, then work in airplane mode with Wi-Fi off. Open **My Journey → Open journal** and save a disposable entry such as `Smoke journal example`. Fully close and reopen the app and check that the entry is present.
2. Open the entry, edit it, and save. Reopen it and check the new text. Make another edit, tap **Back to entries**, and tap **Keep editing**. Check that the draft is still present. Tap **Back to entries → Discard draft** and reopen the entry to verify the last saved text.
3. Use **Export learning activity** in My Journey. Check the JSON for its bookmark and reading history fields and search for `Smoke journal example`. The journal text should be absent.
4. Reopen the disposable entry and tap **Delete entry → Cancel**. Verify the entry is still there, then confirm deletion. After a restart, check that the disposable entry is absent and that other entries can still be opened.
5. Before pilot release, run this flow on iPhone and iPad too. In a disposable installation, verify that the journal is in the platform's excluded backup location and that journal data does not transfer through a backup restore. See the [journal threat model](PRIVACY_SECURITY.md#private-journal).

From `apps/mobile/android`, run `./gradlew :private-journal:testReleaseUnitTest` to test the cipher with fresh IVs, Unicode, a wrong key, truncation, and altered ciphertext.

## Explore study evidence

1. Install the Android test APK as an update, turn on airplane mode, and turn off Wi-Fi. In **Explore**, search `equanimity`. **Matching sources** should show BG 2.48, its labelled study gloss, its attribution, and a study question.
2. Tap **Read BG 2.48 and its sources**. The Library entry should show Sanskrit and the editorial gloss with their respective sources.
3. Return to Explore. **Related by shared concepts** should offer BG 2.47 and BG 6.35 with the concept names. Open either and check that Library shows the corresponding verse.
4. Search `BG 2.47` and check that it is the sole matching source. Search `BG 18.66` and check for “No supporting evidence in the sample corpus.” The results area should show just that message.

## Private group database access

Run `bash backend/supabase/test-local.sh` with PostgreSQL installed. It checks anonymous and outsider access, group-scoped admin permissions, direct write restrictions, and the loss of access after revocation. The concurrent test verifies that an admin queued behind their own revocation cannot revoke the admin who acted first. See the [local database procedure](../backend/supabase/README.md#local-verification).

Run `bash backend/supabase/test-api.sh` with the Supabase CLI. It checks the same group rules through the Data API with access tokens issued by a disposable local Auth service. The invitation tests cover the wrong account, expiry, cancellation, concurrent redemption, and revocation of the issuer or invitee. The SQL run also tests the digest at rest and an unconfirmed Auth email. See the [integration procedure](../backend/supabase/README.md#supabase-auth-and-data-api-tests). Once mobile sync exists, verify removal of cached group data on the next sync after revocation.

## Satsang membership

1. Connect the app to a [local development project or an approved Supabase project](../backend/supabase/README.md#connect-the-mobile-app). Use an existing confirmed test account and a valid invite for its email.
2. In **Satsang → Private groups**, sign in. Paste the code and tap **Join with code**. Check that only groups joined by that account are listed.
3. Revoke a disposable test membership on the server, tap **Refresh groups and sessions**, and check that the revoked group and its sessions disappear. Sign out and verify the sign-in form returns.
4. Force-stop the app with `adb shell am force-stop org.satsang.prototype`, reopen it, and return to **Satsang** to verify that a new sign-in is required. With airplane mode on, open **Library** and search for `equanimity` in **Explore**.

## Upcoming Satsang sessions

1. Install `.build/android/satsang-upcoming-sessions-usb.apk` over the connected membership demo. Leave USB connected to the computer running the local stack.
2. Sign in from **Satsang → Private groups** with the same demo account. If it has already joined the sample group, look for **Sample Satsang study session** under **Upcoming sessions**. Check the group name and compare the start time with the fixture converted to the phone's time zone. For the December 20 demo, the fixture starts December 21, 2026 at 6:30 PM Pacific.
3. Tap **Refresh groups and sessions** and check that the same session returns. Sign out and check that the list disappears.

## Pilot gates

Required before pilot: dependency and type checks; physical Android and iPhone/iPad tests; airplane mode reading/search; restart persistence; accessibility font size/VoiceOver/TalkBack; valid and invalid media links; session timezone; RLS adversarial tests for cross-tenant reads/writes and revocation; sync retries, tombstones, version conflicts; package hash, rollback, license and chapter numbering checks. Validate all released text against its edition. Model evaluation: retrieval recall on curated questions, exact quotation validity, citation precision/coverage, unsupported claims, abstention, plurality and human agency; human adjudication of philosophical boundaries. Test prompt injection in community content. Inspect memory, latency and battery on target devices; choose thresholds after measurement. Block release on privacy leaks, fabricated scripture, unauthorized data or severe accessibility failures. Record version, device, tests and known failures. CI is intentionally deferred until lockfile available.
