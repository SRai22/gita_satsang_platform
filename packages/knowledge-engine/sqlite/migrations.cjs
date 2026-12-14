module.exports = [
  // 001-scripture.sql
  `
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
  `,
  // 002-full-text.sql
  `
CREATE VIRTUAL TABLE passage_fts USING fts5(
  passage_id UNINDEXED,
  sanskrit,
  gloss,
  concept_terms,
  tokenize = 'unicode61 remove_diacritics 2 categories ''L* N* Co M*'''
);

CREATE VIEW passage_search_content AS
WITH concept_terms AS (
  SELECT edition, id AS concept_id, label AS term FROM concepts
  UNION ALL
  SELECT edition, concept_id, alias AS term FROM concept_aliases
)
SELECT p.id AS passage_id, p.edition, scripture.body AS sanskrit, gloss.body AS gloss,
  coalesce((
    SELECT group_concat(term, ' ') FROM (
      SELECT c.term
      FROM passage_concepts AS link
      JOIN concept_terms AS c ON c.edition = link.edition AND c.concept_id = link.concept_id
      WHERE link.passage_id = p.id
      ORDER BY c.term
    )
  ), '') AS concept_terms
FROM passages AS p
JOIN texts AS scripture ON scripture.passage_id = p.id AND scripture.kind = 'scripture'
JOIN texts AS gloss ON gloss.passage_id = p.id AND gloss.kind = 'editorial_gloss';

INSERT INTO passage_fts (passage_id, sanskrit, gloss, concept_terms)
SELECT passage_id, sanskrit, gloss, concept_terms FROM passage_search_content;
  `,
];
