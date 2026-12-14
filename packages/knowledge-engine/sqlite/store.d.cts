import type { Concept } from '../../shared-types/src';
import type { FixtureEdition, FixtureManifest, FixturePassage, FixturePayload } from './fixture-payload.cjs';

export type SqlValue = string | number | null;

export interface ScriptureConnection {
  exec(sql: string): void;
  prepare(sql: string): {
    get(...params: SqlValue[]): unknown;
    all(...params: SqlValue[]): unknown[];
    run(...params: SqlValue[]): unknown;
  };
}

export interface ScripturePassage extends FixturePassage {
  edition: FixtureEdition;
}

export function migrateScriptureStore(db: ScriptureConnection): number;
export function replaceScriptureEdition(db: ScriptureConnection, fixture: { manifest: FixtureManifest; payload: FixturePayload }): boolean;
export function listScripturePassages(db: ScriptureConnection, edition?: FixtureEdition): ScripturePassage[];
export function listScriptureConcepts(db: ScriptureConnection, edition?: FixtureEdition): Pick<Concept, 'id' | 'label'>[];
export function relatedScripturePassages(db: ScriptureConnection, id: string, edition?: FixtureEdition): ScripturePassage[];
export function searchScripture(db: ScriptureConnection, query: string, edition?: FixtureEdition): ScripturePassage[];
