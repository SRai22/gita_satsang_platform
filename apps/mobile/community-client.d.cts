import type { SupabaseClient } from '@supabase/supabase-js';

export type CommunityClient = SupabaseClient;
export type PrivateGroup = { id: string; name: string };
export type UpcomingSession = {
  id: string;
  community_id: string;
  community_name: string;
  title: string;
  starts_at: string;
};

export function createCommunityClient(
  settings?: { url: string; publishableKey: string } | null,
  allowLocalDebug?: boolean
): CommunityClient | null;
export function listPrivateGroups(client: CommunityClient): Promise<PrivateGroup[]>;
export function listUpcomingSessions(client: CommunityClient): Promise<UpcomingSession[]>;
export function joinPrivateGroup(client: CommunityClient, code: string): Promise<'invalid' | 'unavailable' | 'joined'>;
