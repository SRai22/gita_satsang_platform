# Architecture

Provisional ADR-001: Expo/React Native and TypeScript to reuse upstream algorithms; SQLite local persistence; PostgreSQL/Supabase for community; optional local inference native bridge. SDK 54 pinned for the scaffold; validate current SDK, compatibility and accessibility before production. Avoid heavyweight services until measured need. Graphology and SQLite FTS5 are candidates, not required dependencies for the starter.

```mermaid
flowchart TD
  U[Upstream GitaViśva / future sources] --> I[Build-time ingest / rights and integrity gate]
  I --> P[Versioned scripture package]
  P --> K[Local SQLite knowledge / graph / search]
  UI[Expo mobile and tablet] --> K
  UI --> L[Local learning metadata]
  UI --> J[Separate private journal]
  K --> E[Evidence packet builder]
  L --> E
  E --> M[Optional on-device model]
  M --> V[Citation and claim checks]
  V --> UI
  UI <--> C[Authorized community cache and sync]
  C <--> S[Supabase Auth / PostgreSQL / RLS]
  UI --> X[Zoom / YouTube links]
```

Three separate stores: immutable versioned scripture; mutable tenant-scoped community; local personal metadata and separate private journal. Only approved learning metadata can enter evidence packets; journal has no retrieval path. Community evidence permitted only for current membership and explicitly selected local context. No cloud inference fallback. Build-time ingest, not scraping on device. Use stable source namespaces and versioned adapters.

Repository boundaries: apps/mobile (UI), shared-types, knowledge-engine, media-engine implemented as starters. inquiry, learning, AI, community and package engines are planned packages created when a vertical slice needs them, not empty abstractions. Admin app future. Backend and pipeline docs describe planned interfaces; no infrastructure deployed. CI must verify core, mobile typecheck, package checks and integration tests as available.
