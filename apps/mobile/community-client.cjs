const { createClient } = require('@supabase/supabase-js');
const { readCommunityConfig } = require('./community-config.cjs');

function createCommunityClient(settings, allowLocalDebug = false) {
  const config = readCommunityConfig(settings?.url, settings?.publishableKey);
  if (!config || (config.localDebug && !allowLocalDebug)) return null;

  return createClient(config.url, config.publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

async function listPrivateGroups(client) {
  const { data, error } = await client.from('communities').select('id,name').order('name').order('id');
  if (error) throw error;
  return data;
}

async function listUpcomingSessions(client) {
  const { data, error } = await client.rpc('upcoming_community_sessions');
  if (error) throw error;
  return data;
}

async function joinPrivateGroup(client, input) {
  const code = input.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(code)) return 'invalid';

  const { data, error } = await client.rpc('redeem_community_invite', { p_token: code });
  if (error) throw error;
  return data === null ? 'unavailable' : 'joined';
}

module.exports = { createCommunityClient, listPrivateGroups, listUpcomingSessions, joinPrivateGroup };
