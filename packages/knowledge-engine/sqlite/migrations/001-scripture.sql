CREATE TABLE packages (
  edition TEXT PRIMARY KEY NOT NULL,
  format_version INTEGER NOT NULL,
  purpose TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL
) STRICT;

CREATE TABLE passages (
  id TEXT PRIMARY KEY NOT NULL,
  edition TEXT NOT NULL REFERENCES packages(edition) ON DELETE CASCADE,
  source_id TEXT NOT NULL,
  ref TEXT NOT NULL,
  chapter INTEGER NOT NULL CHECK (chapter BETWEEN 1 AND 18),
  verse INTEGER NOT NULL CHECK (verse > 0),
  canonical INTEGER NOT NULL CHECK (canonical IN (0, 1)),
  traditional_id TEXT,
  citation TEXT NOT NULL,
  UNIQUE (edition, ref),
  UNIQUE (edition, source_id),
  UNIQUE (edition, id),
  CHECK (canonical = (traditional_id IS NOT NULL))
) STRICT;

CREATE TABLE texts (
  passage_id TEXT NOT NULL REFERENCES passages(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('scripture', 'editorial_gloss')),
  body TEXT NOT NULL,
  source TEXT NOT NULL,
  source_version TEXT NOT NULL,
  rights TEXT NOT NULL CHECK (rights IN ('cleared', 'pending', 'restricted')),
  PRIMARY KEY (passage_id, kind)
) STRICT;

CREATE TABLE concepts (
  edition TEXT NOT NULL REFERENCES packages(edition) ON DELETE CASCADE,
  id TEXT NOT NULL,
  label TEXT NOT NULL,
  PRIMARY KEY (edition, id)
) STRICT;

CREATE TABLE concept_aliases (
  edition TEXT NOT NULL,
  concept_id TEXT NOT NULL,
  alias TEXT NOT NULL,
  PRIMARY KEY (edition, concept_id, alias),
  FOREIGN KEY (edition, concept_id) REFERENCES concepts(edition, id) ON DELETE CASCADE
) STRICT;

CREATE TABLE passage_concepts (
  passage_id TEXT NOT NULL,
  concept_id TEXT NOT NULL,
  edition TEXT NOT NULL,
  PRIMARY KEY (passage_id, concept_id),
  FOREIGN KEY (edition, passage_id) REFERENCES passages(edition, id) ON DELETE CASCADE,
  FOREIGN KEY (edition, concept_id) REFERENCES concepts(edition, id) ON DELETE CASCADE
) STRICT;

CREATE INDEX passage_concepts_by_concept ON passage_concepts (edition, concept_id);
