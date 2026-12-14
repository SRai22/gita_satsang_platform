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
