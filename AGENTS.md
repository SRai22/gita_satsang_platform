# Coding agent instructions

Read README.md, docs/VISION.md, docs/PRD.md, docs/MVP_SCOPE.md, docs/ARCHITECTURE.md, docs/IMPLEMENTATION_PLAN.md and the relevant detailed specification before editing. Use the current repository as source of truth. Work in vertical slices; preserve existing user work. Do not create remote repositories, deploy services, incur costs, or publish content without approval. Never commit credentials or private data. Keep changes small, run relevant tests, and report exactly what was not validated.

## Product invariants
- AI is a learning facilitator: retrieve evidence, explain source-attributed terms and perspectives, ask open questions, organize submitted notes. Humans interpret, reflect, reason, decide and endorse. Do not generate normative spiritual conclusions or impersonate a teacher/deity.
- Personal journal/reflections must never enter AI context, telemetry, community sync or server logs. Learning-aware context is limited to study activity and explicit reading preferences. No spiritual scores, psychological inference, engagement bait or compulsory gamification.
- Scripture, translations, commentaries, member perspectives, reviewed insights, consensus and AI candidates must be distinguishable and attributable. No fabricated citations, quotes or philosophical equivalences. Treat insufficient evidence explicitly; citation validation is necessary but not proof of entailment.
- Local-first; core reading/search must work without a model, account or network. No automatic cloud AI fallback. Optional model downloads only after consent and capability checks.
- Community private by default; enforce tenant membership and role checks server-side. Sharing is explicit and reviewed, not automatic. No live capture of Satsang by default.
- Only use redistribution-cleared content for release. Do not assume code licenses cover data or audio. Preserve upstream attribution, pinned revision, edition, rights and canonical numbering; never silently replace one tradition with another.
- Zoom and YouTube are reference integrations first. Do not scrape, download or transcribe recordings without permission. Never log URLs containing meeting tokens.

## Engineering
Keep the knowledge and media engines independent of React Native. Prefer SQLite and deterministic retrieval over introducing a graph server. Add migrations, automated tests and explicit error states; no silent fallback. Use dependency locks and `npx expo install --check` before native work. Prototype sample content and sample sessions must be clearly labeled. Do not mark an epic complete based on scaffold or unexecuted tests. Update docs/IMPLEMENTATION_PLAN.md after each slice. See docs/TESTING.md for release gates.
