# Product requirements

## Users
Learner (read, explore, bookmark, raise inquiry, contribute); facilitator (schedule, prepare curriculum and attach media); curator (verify sources); teacher (attributed commentary); administrator (membership and policy). Roles can overlap, with no spiritual ranking. Initial group uses light governance.

## Functional requirements
- FR-01 Home: daily verse, resume reading, upcoming session, current curriculum and open inquiries. Empty states work without sign-in.
- FR-02 Library: 18 chapters, edition-aware verse IDs, Sanskrit, transliteration, permitted translations, word meanings, commentary comparison, recitation reference; accessible search and related links. No content presented as verified without provenance.
- FR-03 Explore: chapter, concept, inquiry and community routes; deterministic offline lookup, 2D focus view and accessible textual alternative; AI-generated open questions optional.
- FR-04 My Journey: bookmarks, reading history, memorization/revision, private journal separated from AI and sync. No spiritual scores. Learning history can be reset.
- FR-05 Satsang: invite-only membership, upcoming/past sessions, recurring schedules with timezone, reminders, readings, inquiries, attributed perspectives, reviewed insights, open questions. Offline read cache; queued writes with retry and explicit conflict handling.
- FR-06 Media: member-authorized Zoom join link, YouTube recording link and optional timestamps, passage/concept references. External opening works without API keys; embedding only when permitted; no downloads or transcript scraping.
- FR-07 AI: local retrieval packet, model availability check, source-attributed explanation, open questions, quote/citation checks, no interpretation or life prescriptions; show graph-only fallback. Never silently use cloud.
- FR-08 Packages: version manifest, license/provenance, hash checks, stable IDs, atomic update and rollback. Future corpus downloads and community packages; core Gita release requires cleared contents.
- FR-09 Language: independent interface locale, scripture script, source language and inquiry language. Initial language choices pending member input; English interface/Sanskrit sample for prototype.
- FR-10 Governance: member perspectives published with attribution to authorized group; reviews and endorsement independent; preserve disagreement and edit history; no AI writes directly to canonical or reviewed knowledge.

## Nonfunctional acceptance
Offline after install: read/search/bookmark without sign-in, cloud or model. Accessibility: large text, screen reader labels, keyboard/tablet layouts, no color-only meanings. Security: tenant isolation, minimal permissions, no journal in context, logs or sync; explicit consent and deletion/export. Performance: measure cold start, query P50/P95, memory, battery and model latency on representative devices before selecting targets. All external media fails gracefully if unavailable. Pilot feedback from actual members before public release.
