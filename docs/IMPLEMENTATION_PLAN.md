# Implementation backlog

Status legend — scaffolded: source exists and native verification is pending. In progress: part of the task has been implemented. Verified locally: the recorded checks passed and a repository or device step remains. Done: tested in the stated environment. Open: work has yet to start. No remote project or issue tracker created.

| ID | Status | Task | Acceptance / dependencies |
|---|---|---|---|
| P0-01 | done | Document agreed product decisions and agent boundaries | docs + AGENTS.md present |
| P0-02 | verified locally | Expo workspace and five tabs | Mobile typecheck and physical Android reader smoke test passed. iPhone and iPad installation and smoke testing remain pending. |
| P0-03 | done | Deterministic fixture retrieval and URL validation | Six core tests pass |
| P0-04 | verified locally | Dependency lock and SDK/runtime decision | The root lockfile covers the workspace manifests. `npm ci` and Expo compatibility check passed with Expo 54.0.38, React Native 0.81.5, and Node 24.18.0. Production SDK assessment remains pending. |
| P0-05 | verified locally | GitaViśva schema/rights inventory | Pinned revision, candidate schemas, and chapter 13 anchors verified. Field-level inventory recorded. Redistribution clearance remains pending. |
| P1-01 | done | Normalize corpus and package validation | Three project samples export reproducibly to a validated prototype package. Synthetic records cover chapter 13 numbering, and tests cover duplicate, malformed, and corrupted records. |
| P1-02 | done | SQLite scripture store and FTS | Validated fixtures imported into a file-backed store. Offline queries, migration, and rollback passed on Node 22.13.0 and 24.18.0 with the locked FTS5 driver. |
| P1-03 | verified locally | Full reader and accessible related links | The three-verse SQLite preview opens offline on Android. Complete the on-device reader interaction and assistive technology checks. The full reader still needs a cleared 18-chapter corpus and verified edition mappings. |
| P2-01 | verified locally | Learning activity and bookmarks | My Journey exports versioned bookmark and history JSON and clears reading history with confirmation. SQLite tests checked export scope and persistence. The user reported the Android smoke test passed. Apple device checks remain pending. |
| P2-02 | verified locally | Daily learning, study journeys, memorization | The three-verse preview offers a local-date daily verse, Sanskrit recall, and a resumable guided study in My Journey. The user reported passing Android smoke tests for all three. Apple device and separate accessibility results remain pending. The release corpus depends on P1-03. |
| P2-03 | verified locally | Isolated private journal | My Journey supports offline entry creation, editing, and deletion. The user reported passing the Android journal smoke test. Isolation and Android cipher tests passed. Backup and restore, Apple device, and accessibility checks remain pending. |
| P3-01 | verified locally | Local model capability benchmark (parallel) | Two Redmi CPU builds completed the same eight cases. The ARM dot-product build reduced median first text from 37.9 s to 9.31 s. Both passed three status and citation checks. Other model and Apple device comparisons remain pending. |
| P3-02 | verified locally | Evidence packet generation and validation | Explore displays attributed SQLite matches, a study question, and bounded links based on shared concepts. The user reported the Android smoke test passed. Apple device checks and review of future model-generated claims remain pending. |
| P4-01 | in progress | Private group auth/RLS/sync | Local Auth and Data API tests passed. The user verified sign-in, invite redemption, and sign-in after force-stop on Android. Invite delivery and offline sync remain pending. |
| P4-02 | in progress | Session curriculum and reminders | Upcoming private-group sessions passed Data API and Android smoke tests. Scheduling, recurrence, curriculum, and reminders remain pending. |
| P4-03 | scaffolded | Zoom/YouTube links | P4-01/02 for shared links; native launch, timestamps/archive |
| P4-04 | open | Inquiries, attributed perspectives, reviews | P4-01; edit history, status and visibility independent |
| P5-01 | open | Pilot with existing group | rights, accessibility, device tests and feedback |
| P6-01 | deferred | Upanishads, Vedas, sharing and native meetings | permission and pilot gates |

December 13, 2026 — the clean lockfile install, all six core tests, mobile typecheck, and Expo compatibility check passed. Gradle assembled a signed Android test APK with an embedded JavaScript bundle. The user confirmed all four airplane-mode checks on a Redmi Note 9S (Android 12, MIUI 14) using Satsang 0.1.0 build 1, including reading, reference and concept search, bookmark persistence, and resume after restart.

December 13, 2026 — pinned and reviewed the GitaViśva snapshot. The artifact fingerprints, schema findings, numbering crosswalk, and rights review are in the [pipeline inventory](../pipelines/gitaviswa/README.md).

December 13, 2026 — validated the deterministic fixture package at `.build/fixtures/gita.package.json`. All ten automated tests and the mobile typecheck passed.

December 13, 2026 — built the schema version 2 fixture database at `.build/fixtures/gita.sqlite`. Verified offline exact and full-text retrieval, migration backfill, and atomic replacement of one edition at a time.

December 13, 2026 — the mobile app now seeds its own SQLite database with the three fixture verses. The signed Android update opened in airplane mode on the Redmi Note 9S and showed an existing bookmark and study history. All 16 tests passed. The remaining reader checks are listed in the [mobile smoke test](TESTING.md#mobile-sqlite-reader-smoke-test).

December 13, 2026 — added the [My Journey activity controls](TESTING.md#my-journey-activity-controls). The JSON export contains the stored bookmark and reading history passage IDs. Clearing reading history resets Continue learning and keeps bookmarks. All 19 tests passed.

December 13, 2026 — added [offline verse practice](TESTING.md#daily-verse-and-offline-practice), with hidden Sanskrit on entry and a reveal control using the verse's original attribution. Changed Today's shloka to rotate by local date. All 22 tests and the signed Android build passed.

December 13, 2026 — the user reported that all checks passed in the Android phone smoke test for daily verse, offline practice, and My Journey export and reset. This records the functional phone smoke result. Apple device and separate assistive technology results remain pending.

December 13, 2026 — added a [guided study journey](TESTING.md#guided-study-journey) through BG 2.47, BG 2.48, and BG 6.35, with a study question at each step. The app stores the resume point and completion on the device. SQLite tests verified resume and replay across restarts and preserved the saved step after a rejected write.

December 13, 2026 — the user reported that the guided study smoke test passed on Android, including verse navigation, offline resume after closing the app, completion, and replay. Separate accessibility and Apple device results remain pending.

December 13, 2026 — added the [private journal](PRIVACY_SECURITY.md#private-journal) in My Journey, with encrypted native storage and separate keys for Android and Apple devices. The 28 Node tests, two Android JVM cipher tests, and signed Android build passed. The journal smoke test and platform backup checks remain pending on physical devices.

December 13, 2026 — the user reported passing the [Android journal smoke test](TESTING.md#private-journal), covering offline persistence, editing and discarding a draft, learning export isolation, and deletion after restart. Backup and restore, Apple device, and accessibility results remain pending.

December 13, 2026 — ran the first [local model benchmark](../benchmarks/local-model/RESULTS.md). The Redmi completed eight fixture-only prompts. Three responses passed the status and citation checks and the exact Sanskrit quotation check failed. The measured latency and answer quality support keeping the offline reader as the current Redmi pilot path.

December 14, 2026 — reviewed the [ARM dot-product comparison](../benchmarks/local-model/RESULTS.md#arm-dot-product-follow-up). The optimized build reduced median first-text time by 75%, increased memory use, and still produced unsupported content. The Redmi pilot continues to use the offline reader.

December 14, 2026 — added [offline evidence packets](AI_ARCHITECTURE.md#offline-explore-evidence) to Explore. Exact searches display attributed direct matches and links based on shared concepts. Missing references show insufficient evidence. A structured candidate check screens citations and quotes before human review.

The user reported that all [Explore evidence smoke tests](TESTING.md#explore-study-evidence) passed on Android after checking offline matching sources, Library links, related verses, and the missing-verse message.

December 14, 2026 — added the [private group database foundation](../backend/supabase/README.md). The PostgreSQL 16.16 checks passed for anonymous and outsider denial, membership and roster visibility, restricted writes, and concurrent revocation.

December 14, 2026 — passed the [local Supabase Auth and Data API tests](../backend/supabase/README.md#supabase-auth-and-data-api-tests) with four synthetic users and two groups. An existing Auth session lost access to the revoked group on the next API read and still had access to its other group.

December 14, 2026 — verified [invite-only membership](../backend/supabase/README.md#invite-only-membership) on the local Supabase stack. Admins can issue and cancel codes for their group, and the invited confirmed account can join as a learner. Concurrent requests added at most one membership, and a revoked membership could not be restored by a code.

December 20, 2026 — added optional [Satsang sign-in and invite redemption](../backend/supabase/README.md#connect-the-mobile-app). The mobile client passed a local Supabase test for signing in, joining with a code, refreshing after revocation, and signing out. Sessions last for the current app process.

December 20, 2026 — confirmed that the first Satsang APK on the phone had no project connection. Added a [connected Android USB demo](../backend/supabase/README.md#standalone-android-usb-demo) with synthetic credentials, an unused invite and loopback-only access to the local stack.

December 20, 2026 — the user verified sign-in, joining the group with a code, and the sign-in form returning after a force-stop on Android. The [upcoming session list](TESTING.md#upcoming-satsang-sessions) now loads live from Supabase for active group members. The existing USB demo account and membership were preserved, and the app client returned the sample session.

December 20, 2026 — the user verified on Android that the sample session showed the correct local time, returned after refresh, and disappeared on sign-out.

Next, add one-off session scheduling for group facilitators. P3-01 still needs another model or backend and Apple device measurements using the same cases. Journal backup and restore and Apple device checks remain pending. Ingestion of the remaining chapters is subject to source clearance and edition checks.
