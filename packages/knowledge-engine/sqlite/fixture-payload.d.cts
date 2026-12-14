import type { Concept, Passage } from '../../shared-types/src';

export type FixtureEdition = 'traditional' | 'gitaviswa-701';

export interface FixturePassage extends Passage {
  sourceId: string;
  ref: string;
  canonical: boolean;
  traditionalId: string | null;
}

export interface FixturePayload {
  edition: FixtureEdition;
  concepts: readonly Concept[];
  passages: readonly FixturePassage[];
}

export interface FixtureManifest {
  formatVersion: 1;
  purpose: 'prototype-fixture';
  passageCount: number;
  conceptCount: number;
  payloadSha256: string;
}

export interface FixtureInput {
  edition: FixtureEdition;
  concepts: readonly Concept[];
  verses: readonly (Omit<Passage, 'sanskrit' | 'citation'> & {
    ref: string;
    canonical: boolean;
    sanskrit: readonly string[];
  })[];
}

export function prototypeFixtureInput(corpus: { concepts: readonly Concept[]; passages: readonly Passage[] }): FixtureInput;
export function buildFixturePayload(input: FixtureInput): FixturePayload;
export function createFixtureManifest(payload: FixturePayload, payloadSha256: string): FixtureManifest;
