# GitaViśva source inventory

Reviewed December 13, 2026. The candidate snapshot is GitaViśva 1.1.0 at commit `08eaa0de97aaec4c6a340bfafbcb7bc11018cf63`. Both JSON documents declare data format `1.0.0`. Use this revision as a reference for the fixture adapter. Release clearance remains pending. [Pinned revision](https://github.com/HimanshuMohanty-Git24/gitaviswa/commit/08eaa0de97aaec4c6a340bfafbcb7bc11018cf63) · [Upstream package metadata](https://github.com/HimanshuMohanty-Git24/gitaviswa/blob/08eaa0de97aaec4c6a340bfafbcb7bc11018cf63/package.json)

## Artifacts and schema

Paths and Git object IDs are from the [pinned tree](https://api.github.com/repos/HimanshuMohanty-Git24/gitaviswa/git/trees/08eaa0de97aaec4c6a340bfafbcb7bc11018cf63?recursive=1). Blob IDs identify the upstream files. Compute the package's own SHA-256 hashes when building from cleared inputs.

| Artifact under `public/data/` | Git object ID | Observed format |
| --- | --- | --- |
| `gita-verses.json` | `db0112b0a8fafe67ea4ad9bdb696d9f2dc2de5d6` | `meta`, `authors`, `chapters`, `verses`. Verse rows include `id`, `ref`, integer `chapter` and `verse`, source `order`, `canonical`, and arrays for `sanskrit`, `iast`, and `transliteration`. Translations are keyed by language and then author ID. Prose, word meanings, and media links need their own provenance. |
| `gita-graph.json` | `a34d77752da424a9eba79ee6980957ea3d781b96` | `meta`, `schema`, `nodes`, `edges`, and supporting collections. Nodes have `id` and `type`. Edges have `source`, `target`, `type`, `weight`, and optional `props`. The saved `stats` reports 857 nodes and 5,350 edges. |
| `commentary/` | `dce0c4d9eebf43d96c6dffd5ba71ca6f3ab0c8ca` (tree) | 701 files named `BG_<chapter>.<verse>.json`. Each has `id`, `ref`, and `commentaries`. The verified `BG_13.1.json` sample had `authorId`, `author`, `school`, `lang`, and `text`, with optional `source`, `translator`, `work`, and `none` in some rows. |
| `gita-cypher-seed.cypher` and `gita-embeddings.json` | `42e587caffd554fcfdd09640e3b3e0988f312b08` and `762ab49eedae48c2b6cc812da83bd387960d408f` | Derived Neo4j seed and embedding index. Neither is required for deterministic SQLite retrieval. |

The release graph's `meta.provenance` points to local build-cache files. The upstream source configuration names primary and fallback repositories on mutable branches. The GitaViśva commit pins these compiled files but does not establish the exact input revisions or editions used to create them. Preserve the artifact ID and record the original edition and rights evidence separately when available. [Graph and verse generator](https://github.com/HimanshuMohanty-Git24/gitaviswa/blob/08eaa0de97aaec4c6a340bfafbcb7bc11018cf63/scripts/build-gita-knowledge-graph.mjs) · [Source configuration](https://github.com/HimanshuMohanty-Git24/gitaviswa/blob/08eaa0de97aaec4c6a340bfafbcb7bc11018cf63/scripts/lib/sources.mjs)

## Chapter 13 crosswalk

The pinned graph has 35 consecutive chapter 13 rows. Arjuna's opening question is `BG_13.1` with `canonical: false`. The other 34 rows have `canonical: true`. The 700-verse comparison edition prints the opening question without a verse number. The 1922 Besant edition numbers it as 13.1. Match references by edition and Sanskrit text. [Pinned numbering notes](https://github.com/HimanshuMohanty-Git24/gitaviswa/blob/08eaa0de97aaec4c6a340bfafbcb7bc11018cf63/README.md#implementation-notes-and-deviations) · [700-verse comparison edition](https://usronline.net/wp-content/uploads/2024/05/srimad-bhagavad-gita-english-translation.pdf#page=60) · [Besant, Discourse 13](https://en.wikisource.org/wiki/Bhagavad-Gita_(Besant_4th)/Discourse_13)

| Pinned upstream ID | 700-verse reference | Checked text anchor |
| --- | --- | --- |
| `BG_13.1` | Unnumbered variant | Arjuna's opening question about the field, its knower, and knowledge |
| `BG_13.2` | `13.1` | Krishna describes the body as the field |
| `BG_13.35` | `13.34` | The closing verse on discerning the field and its knower |
| `BG_14.1` | `14.1` | Krishna introduces the teaching of chapter 14 |

For this comparison, `BG_13.2` through `BG_13.35` map to `13.1` through `13.34`. Keep the original upstream reference and the mapped edition-aware ID. Give the opening question a separate variant ID with no 700-verse alias. Leave references outside chapter 13 unchanged by this rule. Confirm their text anchors independently before mapping other editions or media.

## Rights inventory

| Material | Evidence and disposition |
| --- | --- |
| GitaViśva software and associated documentation | MIT. Retain its copyright and license notices if reusing covered material. [Pinned license](https://github.com/HimanshuMohanty-Git24/gitaviswa/blob/08eaa0de97aaec4c6a340bfafbcb7bc11018cf63/LICENSE) |
| Sanskrit, speaker headings, and transliteration in the compiled data | Candidate inputs. The artifact combines a digital transcription with source and generated transliterations. Confirm a specific edition, transcription rights, and source revision before bundling. The 1922 Besant scan contains Devanagari and English, and Wikimedia labels it public domain in the United States and in the other jurisdictions covered by its notice. It is an independently traceable candidate for a later edition review. [Upstream credits](https://github.com/HimanshuMohanty-Git24/gitaviswa/blob/08eaa0de97aaec4c6a340bfafbcb7bc11018cf63/README.md#credits-and-licences) · [Besant edition scan](https://en.wikisource.org/wiki/File:Bhagavad_Gita_-_Annie_Besant_4th_edition.djvu) |
| Translations, chapter summaries, word meanings, and commentary | Hold for item-level clearance. GitaViśva credits `gita/gita` (Unlicense), a mirror, and supplemental `vedicscriptures/bhagavad-gita` (GPL-3.0), and expressly reserves translators' and commentators' respective rights. The second commentary pass mixes source material, including translated commentary and completions. Record work, edition, author, translator, publisher or rights holder, source revision, and permission before distribution. [Upstream credits](https://github.com/HimanshuMohanty-Git24/gitaviswa/blob/08eaa0de97aaec4c6a340bfafbcb7bc11018cf63/README.md#credits-and-licences) · [Supplemental commentary generator](https://github.com/HimanshuMohanty-Git24/gitaviswa/blob/08eaa0de97aaec4c6a340bfafbcb7bc11018cf63/scripts/build-commentary-extras.mjs) |
| Graph prose, translation snippets, relationships, Cypher, and embeddings | Hold the generated artifacts for field-level provenance and rights review. Verse nodes can contain excerpts of the default translation. Graph relations include lexical matches and editorial interpretation. Keep lexical evidence and attributed interpretation distinguishable in any later import. [Graph generator](https://github.com/HimanshuMohanty-Git24/gitaviswa/blob/08eaa0de97aaec4c6a340bfafbcb7bc11018cf63/scripts/build-gita-knowledge-graph.mjs) |
| Recitations | GitaViśva references external per-verse and whole-chapter recordings. Recording permissions are unverified. Exclude them from the offline package and check provider terms before adding playback. [Upstream credits](https://github.com/HimanshuMohanty-Git24/gitaviswa/blob/08eaa0de97aaec4c6a340bfafbcb7bc11018cf63/README.md#credits-and-licences) |

## Build and check the prototype fixture package

Run from the repository root after installing dependencies.

```sh
npm run data:fixtures
npm run data:fixtures:check
```

The first command builds `.build/fixtures/gita.package.json` from the three sample passages and concept records already in the knowledge engine. The second command checks the saved version 1 package. Its manifest identifies a `prototype-fixture` and records the passage count, concept count, and SHA-256 of the normalized JSON payload. The builder sorts records and concept links and leaves verse line order intact. Scripture and the editorial gloss each retain their own provenance and rights status.

Passage IDs identify their own edition. `sourceId` and `ref` retain the input coordinates. `traditionalId` holds the 700-verse mapping where one exists. Synthetic test records cover the GitaViśva numbering and keep its opening question's `traditionalId` null. The generated package contains the existing app samples. Full-corpus import and recording use remain subject to the [ingestion requirements](../../docs/DATA_INGESTION.md).

## Import and query SQLite

With the fixture package built, run these commands from the repository root.

```sh
npm run data:sqlite
npm run data:sqlite:search -- 'BG 2.47'
npm run data:sqlite:search -- equanimity
npm run data:sqlite:search -- 'अभ्यासेन'
```

The importer validates the package before writing `.build/fixtures/gita.sqlite`. Migration 1 stores editions, passage IDs, attributed text, and concept links. Migration 2 builds the FTS5 index from those rows. Imports replace one edition at a time in a transaction, and a repeat with the same payload hash keeps the existing edition. The reader CLI opens the database read-only.

Search defaults to the `traditional` edition. A bare reference or `BG` citation uses an exact lookup in the selected edition. Full-text queries include Sanskrit, study glosses, and concept labels and aliases. Cite the edition shown in the result when references differ. The desktop commands use the locked `better-sqlite3` 12.11.1 development dependency. Its native addon bundles FTS5. Run `npm ci` under the Node major you use for these commands, and repeat it when switching majors. [Bundled SQLite options](https://github.com/WiseLibs/better-sqlite3/blob/v12.11.1/docs/compilation.md#bundled-configuration) · [SQLite FTS5](https://www.sqlite.org/fts5.html)

The mobile reader uses the same fixture normalization, SHA-256, schema migrations, and retrieval code. On first launch, Expo SQLite seeds `satsang-scripture.sqlite` from the three bundled sample records. The app seeds and queries this database offline. Bookmarks and history use separate local storage.
