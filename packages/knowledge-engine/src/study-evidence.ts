import type { Passage, Provenance } from '../../shared-types/src';

type EditionPassage = Passage & { edition: string };
type Excerpt = { text: string; provenance: Provenance };

type SourceVerse = {
  passageId: string;
  edition: string;
  citation: string;
  sanskrit: Excerpt;
  studyGloss: Excerpt;
};

type RelatedVerse = {
  passageId: string;
  citation: string;
  sharedConceptIds: readonly string[];
};

export type StudyEvidencePacket = {
  status: 'sources_found' | 'insufficient_evidence';
  sources: readonly SourceVerse[];
  related: readonly RelatedVerse[];
  studyQuestion: string | null;
};

const maxSources = 3;
const maxRelated = 3;

function excerpt(text: string, { source, version, evidenceKind, rights }: Provenance): Excerpt {
  return { text, provenance: { source, version, evidenceKind, rights } };
}

function relatedVerses(
  sources: readonly EditionPassage[],
  matchedIds: ReadonlySet<string>,
  findRelated: (passageId: string) => readonly EditionPassage[],
): RelatedVerse[] {
  const related = new Map<string, RelatedVerse>();
  for (const source of sources) {
    for (const candidate of findRelated(source.id)) {
      if (candidate.edition !== source.edition || matchedIds.has(candidate.id) || related.has(candidate.id)) continue;
      const sharedConceptIds = source.conceptIds.filter((id) => candidate.conceptIds.includes(id));
      if (!sharedConceptIds.length) continue;

      related.set(candidate.id, { passageId: candidate.id, citation: candidate.citation, sharedConceptIds });
      if (related.size === maxRelated) return [...related.values()];
    }
  }
  return [...related.values()];
}

export function buildStudyEvidence(
  matches: readonly EditionPassage[],
  findRelated: (passageId: string) => readonly EditionPassage[],
): StudyEvidencePacket {
  if (!matches.length) return { status: 'insufficient_evidence', sources: [], related: [], studyQuestion: null };
  if (matches.some((passage) => passage.edition !== matches[0].edition)) {
    throw new Error('Study evidence must come from a single edition');
  }

  const sources = matches.slice(0, maxSources);
  const matchedIds = new Set(matches.map(({ id }) => id));
  return {
    status: 'sources_found',
    sources: sources.map((passage) => ({
      passageId: passage.id,
      edition: passage.edition,
      citation: passage.citation,
      sanskrit: excerpt(passage.sanskrit, passage.provenance),
      studyGloss: excerpt(passage.gloss, passage.glossProvenance),
    })),
    related: relatedVerses(sources, matchedIds, findRelated),
    studyQuestion: sources.length === 1 ? 'What stands out in the wording of this verse?'
      : 'What similarities or differences do you notice in the wording of these verses?',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function checksReference(value: unknown, sources: ReadonlyMap<string, SourceVerse>): boolean {
  if (!isRecord(value) || typeof value.passageId !== 'string') return false;
  const source = sources.get(value.passageId);
  if (!source || (value.kind !== 'scripture' && value.kind !== 'editorial_gloss')) return false;

  const excerpt = value.kind === 'scripture' ? source.sanskrit : source.studyGloss;
  if (excerpt.provenance.evidenceKind !== value.kind) return false;
  if (value.quote === undefined) return true;
  return typeof value.quote === 'string' && value.quote.trim().length > 0
    && excerpt.text.normalize('NFC').includes(value.quote.normalize('NFC'));
}

export type StudyCandidateCheck =
  | { status: 'evidence_only'; reason: 'insufficient_evidence' | 'invalid_candidate' }
  | { status: 'needs_review' };

export function checkStudyCandidate(packet: StudyEvidencePacket, candidate: unknown): StudyCandidateCheck {
  if (packet.status === 'insufficient_evidence' || !packet.sources.length) {
    return { status: 'evidence_only', reason: 'insufficient_evidence' };
  }

  const sources = new Map(packet.sources.map((source) => [source.passageId, source]));
  const valid = isRecord(candidate) && candidate.status === 'supported'
    && Array.isArray(candidate.claims) && candidate.claims.length > 0
    && candidate.claims.every((claim) => isRecord(claim)
      && typeof claim.text === 'string' && claim.text.trim().length > 0
      && Array.isArray(claim.references) && claim.references.length > 0
      && claim.references.every((reference) => checksReference(reference, sources)));

  return valid ? { status: 'needs_review' } : { status: 'evidence_only', reason: 'invalid_candidate' };
}
