# Implementation backlog

Status legend — scaffolded: source exists and native verification is pending. Verified locally: the recorded checks passed and a repository or device step remains. Done: tested in the stated environment. Open: work has yet to start. No remote project or issue tracker created.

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
| P2-01 | verified locally | Learning activity and bookmarks | My Journey exports versioned bookmark and history JSON and clears reading history with confirmation. SQLite tests verified older records, export scope, and persistence across reset and reopen. The native chooser and reset interaction still need device checks. |
| P2-02 | verified locally | Daily learning, study journeys, memorization | The three-verse preview follows the local calendar and offers manual Sanskrit recall from Home and Library. Structured study journeys and device checks remain pending. The release corpus depends on P1-03. |
| P2-03 | open | Isolated private journal | privacy threat model, backup exclusions, no AI access tests |
| P3-01 | open | Local model capability benchmark (parallel) | Android + Apple devices; compare runtime and language quality |
| P3-02 | open | Evidence packet generation and validation | P1-02, P3-01; claim/citation evaluation and graph fallback |
| P4-01 | open | Private group auth/RLS/sync | isolation and revocation tests |
| P4-02 | open | Session curriculum and reminders | P4-01; recurrence and timezone tests |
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

Next, smoke-test the daily verse, practice, and My Journey controls on Android. Full-corpus ingestion remains subject to source clearance. P3-01 can proceed in parallel after dependency and device setup. Prioritize a simple shared session flow for current users ahead of advanced AI.
