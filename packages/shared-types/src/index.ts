export type EvidenceKind = 'scripture' | 'published_translation' | 'editorial_gloss' | 'commentary' | 'curated_link' | 'heuristic_link' | 'member_perspective' | 'reviewed_insight' | 'community_consensus' | 'ai_candidate';
export interface Provenance { source: string; version: string; evidenceKind: EvidenceKind; rights: 'cleared' | 'pending' | 'restricted'; }
export interface Passage { id: string; chapter: number; verse: number; citation: string; sanskrit: string; gloss: string; conceptIds: readonly string[]; provenance: Provenance; glossProvenance: Provenance; }
export interface Concept { id: string; label: string; aliases: readonly string[]; }
export interface LearningContext { exploredPassageIds: readonly string[]; preferredLanguage: string; exploredConceptIds: readonly string[]; }
export interface Inquiry { id: string; communityId: string; authorId: string; question: string; passageIds: string[]; status: 'open'|'revisited'|'closed'; }
export interface Session { id: string; title: string; startsAt: string; passageIds: readonly string[]; meetingUrl?: string; recordingUrl?: string; }
export interface Contribution { id: string; inquiryId: string; authorId: string; text: string; kind: 'perspective'|'reviewed_insight'|'consensus'; sourceIds: string[]; factualReview: 'pending'|'verified'|'disputed'; philosophicalReview: 'not_reviewed'|'reviewed'|'disputed'; endorsement: 'none'|'endorsed'; visibility: 'community'|'shared'|'public'; }
