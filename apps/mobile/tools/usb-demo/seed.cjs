const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');
const { createClient } = require('@supabase/supabase-js');
const { createCommunityClient, joinPrivateGroup, listPrivateGroups } = require('../../community-client.cjs');

async function seed(stackFile) {
  const output = join(dirname(stackFile), 'demo-login.txt');
  if (existsSync(output)) throw new Error('This stack already has a saved demo login.');

  const { env } = JSON.parse(readFileSync(stackFile, 'utf8'));
  const url = new URL(env.API_URL);
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.protocol, 'http:');
  const connection = { url: url.origin, publishableKey: env.PUBLISHABLE_KEY };
  const authOptions = { persistSession: false, autoRefreshToken: false };
  const service = createClient(url.origin, env.SECRET_KEY, { auth: authOptions });

  async function createIdentity(label) {
    const email = `satsang-${label}-${randomBytes(4).toString('hex')}@example.com`;
    const password = randomBytes(12).toString('base64url');
    const { error, data } = await service.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw new Error('Could not create the synthetic account.');
    return { id: data.user.id, email, password };
  }

  async function signIn(identity) {
    const client = createCommunityClient(connection, true);
    const { error } = await client.auth.signInWithPassword({ email: identity.email, password: identity.password });
    if (error) throw new Error('Could not sign in to the synthetic account.');
    return client;
  }

  const [admin, learner, verifier] = await Promise.all([
    createIdentity('admin'), createIdentity('demo'), createIdentity('verify'),
  ]);
  const group = { id: randomUUID(), name: 'Sample Satsang group' };
  const created = await service.from('communities').insert(group);
  if (created.error) throw new Error('Could not create the sample group.');
  const membership = await service.from('community_memberships').insert({
    community_id: group.id, user_id: admin.id, roles: ['admin'],
  });
  if (membership.error) throw new Error('Could not add the sample group admin.');

  const issuer = await signIn(admin);
  async function issue(email) {
    const { data, error } = await issuer.rpc('issue_community_invite', { p_community_id: group.id, p_email: email });
    if (error || data?.length !== 1) throw new Error('Could not issue a synthetic invite.');
    return data[0];
  }

  const invite = await issue(learner.email);
  const verificationInvite = await issue(verifier.email);
  const verifierClient = await signIn(verifier);
  const learnerClient = await signIn(learner);
  assert.deepEqual(await listPrivateGroups(learnerClient), []);
  assert.equal(await joinPrivateGroup(verifierClient, verificationInvite.token), 'joined');
  assert.deepEqual(await listPrivateGroups(verifierClient), [group]);
  const restarted = createCommunityClient(connection, true);
  assert.equal((await restarted.auth.getSession()).data.session, null);
  assert.equal((await issuer.auth.signOut({ scope: 'local' })).error, null);
  assert.equal((await verifierClient.auth.signOut({ scope: 'local' })).error, null);
  assert.equal((await learnerClient.auth.signOut({ scope: 'local' })).error, null);

  writeFileSync(output, [
    'Satsang USB demo',
    `Email: ${learner.email}`,
    `Password: ${learner.password}`,
    `Invite code: ${invite.token}`,
    `Invite expires: ${invite.expires_at}`,
    '',
  ].join('\n'), { flag: 'wx', mode: 0o600 });
  console.log('Verified the local sign-in, join, group list, and empty session in a fresh client.');
  console.log(`Saved the unused invite and synthetic login in ${output}.`);
}

seed(process.argv[2]).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
