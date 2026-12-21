function readCommunityConfig(rawUrl, rawKey) {
  const url = rawUrl?.trim();
  const publishableKey = rawKey?.trim();
  if (!url && !publishableKey) return null;
  if (!url || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey ?? '')) {
    throw new Error('Set both the Satsang Supabase URL and a publishable key.');
  }

  let endpoint;
  try {
    endpoint = new URL(url);
  } catch {
    throw new Error('Enter a valid Supabase project URL.');
  }
  const localDebug = endpoint.protocol === 'http:' &&
    ['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname);
  if ((!localDebug && endpoint.protocol !== 'https:') || endpoint.username || endpoint.password ||
      endpoint.pathname !== '/' || endpoint.search || endpoint.hash) {
    throw new Error('Use a Supabase HTTPS project URL or an HTTP loopback URL for local debugging.');
  }
  return { url: endpoint.origin, publishableKey, localDebug };
}

module.exports = { readCommunityConfig };
