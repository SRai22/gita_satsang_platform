const { readCommunityConfig } = require('./community-config.cjs');

module.exports = ({ config }) => {
  const community = readCommunityConfig(
    process.env.EXPO_PUBLIC_SUPABASE_URL,
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
  const usbDemo = process.env.SATSANG_ANDROID_USB_DEMO === '1';
  if (usbDemo && (!community?.localDebug || new URL(community.url).hostname !== '127.0.0.1')) {
    throw new Error('The Android USB demo requires an HTTP URL on 127.0.0.1 and a publishable key.');
  }
  if (!community) return config;
  return {
    ...config,
    extra: { ...config.extra, community: usbDemo ? { ...community, usbDemo: true } : community },
  };
};
