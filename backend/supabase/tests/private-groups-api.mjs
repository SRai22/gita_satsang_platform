import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createCommunityClient, joinPrivateGroup, listPrivateGroups, listUpcomingSessions } from '../../../apps/mobile/community-client.cjs';

const settings = JSON.parse(readFileSync(0, 'utf8')).env;
const apiUrl = new URL(settings.API_URL);
assert.ok(
  apiUrl.protocol === 'http:' &&
    ['127.0.0.1', 'localhost', '[::1]'].includes(apiUrl.hostname) &&
    apiUrl.port && !apiUrl.username && !apiUrl.password,
  'A loopback URL from the disposable stack is required'
);

const publicKey = settings.PUBLISHABLE_KEY || settings.ANON_KEY;
const serviceKey = settings.SECRET_KEY || settings.SERVICE_ROLE_KEY;
assert.ok(publicKey && serviceKey && publicKey !== serviceKey, 'Both local API keys are required');

async function request(path, { method = 'GET', body, token, key = publicKey, headers = {} } = {}) {
  const response = await fetch(new URL(path, apiUrl), {
    method,
    headers: {
      apikey: key,
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...headers
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(5000)
  });
  const payload = await response.text();
  return { status: response.status, data: payload ? JSON.parse(payload) : undefined };
}

function expectStatus(result, status, label) {
  assert.equal(result.status, status, label);
  return result.data;
}

function expectDenied(result, status, label) {
  assert.equal(expectStatus(result, status, label)?.code, '42501', label);
}

function serviceRequest(path, method, body) {
  return request(path, {
    method, body, key: serviceKey, token: serviceKey.startsWith('sb_secret_') ? undefined : serviceKey
  });
}

async function createIdentity() {
  const credentials = {
    email: `${randomUUID()}@example.com`,
    password: randomUUID()
  };
  const account = await serviceRequest('/auth/v1/admin/users', 'POST', {
    ...credentials, email_confirm: true
  });
  assert.ok([200, 201].includes(account.status), `Create synthetic Auth user returned HTTP ${account.status}`);
  assert.ok(account.data?.id, 'Auth returned a user ID');
  return { id: account.data.id, credentials };
}

async function signIn(identity) {
  const session = expectStatus(await request('/auth/v1/token?grant_type=password', {
    method: 'POST', body: identity.credentials
  }), 200, 'Sign in with the synthetic identity');
  assert.equal(session.user.id, identity.id, 'Session belongs to the provisioned user');
  assert.ok(typeof session.access_token === 'string' && session.access_token.length > 0, 'Auth returned an access token');
  return session.access_token;
}

const communities = '/rest/v1/communities';
const memberships = '/rest/v1/community_memberships';
const revocation = '/rest/v1/rpc/revoke_community_member';
const issueInvite = '/rest/v1/rpc/issue_community_invite';

function revoke(token, community, member) {
  return request(revocation, {
    method: 'POST', body: { p_community_id: community, p_member_id: member }, token
  });
}

async function issueInvitation(token, community, email, expiresIn) {
  const result = await request(issueInvite, {
    method: 'POST', token,
    body: { p_community_id: community, p_email: email, p_expires_in_seconds: expiresIn }
  });
  const invitations = expectStatus(result, 200, 'Issue invitation');
  assert.equal(invitations.length, 1);
  const [invitation] = invitations;
  assert.ok(/^[0-9a-f]{64}$/.test(invitation.token), 'An invitation contains a generated code');
  assert.ok(invitation.invite_id && Number.isFinite(Date.parse(invitation.expires_at)), 'Invitation has an ID and expiry');
  return invitation;
}

function cancelInvitation(token, community, inviteId) {
  return request('/rest/v1/rpc/cancel_community_invite', {
    method: 'POST', token, body: { p_community_id: community, p_invite_id: inviteId }
  });
}

function redeemInvitation(token, inviteCode) {
  return request('/rest/v1/rpc/redeem_community_invite', {
    method: 'POST', token, body: { p_token: inviteCode }
  });
}

async function readCommunities(token) {
  const rows = expectStatus(await request(`${communities}?select=id`, { token }), 200, 'Read communities');
  return rows.map(({ id }) => id).sort();
}

async function readRoster(token, community) {
  const path = `${memberships}?select=user_id,roles,revoked_at&community_id=eq.${community}`;
  return expectStatus(await request(path, { token }), 200, 'Read visible memberships');
}

test('Private groups through Supabase Auth and the Data API', async (suite) => {
  const [admin, learner, otherAdmin, outsider] = await Promise.all(Array.from({ length: 4 }, createIdentity));
  const groupA = randomUUID();
  const groupB = randomUUID();
  function membership(community, identity, roles) {
    return { community_id: community, user_id: identity.id, roles };
  }

  expectStatus(await serviceRequest(communities, 'POST', [
    { id: groupA, name: 'Synthetic Group A' }, { id: groupB, name: 'Synthetic Group B' }
  ]), 201, 'Provision both groups');
  expectStatus(await serviceRequest(memberships, 'POST', [
    membership(groupA, admin, ['admin', 'facilitator']),
    membership(groupA, learner, ['learner']),
    membership(groupB, admin, ['learner']),
    membership(groupB, learner, ['learner']),
    membership(groupB, otherAdmin, ['admin'])
  ]), 201, 'Provision scoped memberships');

  const [adminToken, learnerToken, otherAdminToken, outsiderToken] = await Promise.all(
    [admin, learner, otherAdmin, outsider].map(signIn)
  );

  await suite.test('Auth validates credentials and issues a usable user session', async () => {
    const user = expectStatus(await request('/auth/v1/user', { token: learnerToken }), 200, 'Read active Auth user');
    assert.equal(user.id, learner.id);
    expectStatus(await request('/auth/v1/token?grant_type=password', {
      method: 'POST', body: { email: learner.credentials.email, password: randomUUID() }
    }), 400, 'Reject invalid password');
    expectStatus(await request(communities, { token: 'invalid-session' }), 401, 'Reject invalid access token');
  });

  await suite.test('Guest and signed-in outsider cannot reach private group data', async () => {
    expectDenied(await request(communities), 401, 'Guest group read');
    expectDenied(await request(memberships), 401, 'Guest roster read');
    expectDenied(await revoke(undefined, groupA, learner.id), 401, 'Guest revocation');
    assert.deepEqual(await readCommunities(outsiderToken), []);
    assert.deepEqual(await readRoster(outsiderToken, groupA), []);
    expectDenied(await revoke(outsiderToken, groupA, learner.id), 403, 'Outsider revocation');
  });

  await suite.test('Membership and roster visibility follows each group role', async () => {
    assert.deepEqual(await readCommunities(learnerToken), [groupA, groupB].sort());
    assert.deepEqual(await readCommunities(otherAdminToken), [groupB]);
    assert.deepEqual(await readRoster(otherAdminToken, groupA), []);
    assert.deepEqual((await readRoster(learnerToken, groupA)).map(({ user_id }) => user_id), [learner.id]);
    const adminRoster = await readRoster(adminToken, groupA);
    assert.deepEqual(adminRoster.map(({ user_id }) => user_id).sort(), [admin.id, learner.id].sort());
    assert.deepEqual(adminRoster.find(({ user_id }) => user_id === admin.id).roles, ['admin', 'facilitator']);
    assert.deepEqual((await readRoster(adminToken, groupB)).map(({ user_id }) => user_id), [admin.id]);
  });

  await suite.test('Client writes and out-of-scope revocation are rejected', async () => {
    expectDenied(await request(`${memberships}?user_id=eq.${learner.id}`, {
      method: 'PATCH', body: { roles: ['admin'] }, token: learnerToken
    }), 403, 'Learner cannot self-promote');
    expectDenied(await request(memberships, {
      method: 'POST', body: membership(groupA, outsider, ['learner']), token: adminToken
    }), 403, 'Admin cannot write memberships directly');
    expectDenied(await request(`${memberships}?user_id=eq.${learner.id}`, {
      method: 'DELETE', token: adminToken
    }), 403, 'Admin cannot delete memberships directly');
    expectDenied(await revoke(learnerToken, groupA, admin.id), 403, 'Learner cannot revoke');
    expectDenied(await revoke(adminToken, groupB, learner.id), 403, 'Admin rights do not cross groups');
    expectDenied(await revoke(adminToken, groupA, admin.id), 403, 'Admin cannot self-revoke');
  });

  await suite.test('Privileged helper schema is absent from the Data API', async () => {
    const result = await request('/rest/v1/rpc/active_community_roles', {
      method: 'POST', body: { p_community_id: groupA }, token: adminToken,
      headers: { 'Content-Profile': 'satsang_private' }
    });
    assert.equal(expectStatus(result, 406, 'Private schema is not exposed')?.code, 'PGRST106');
  });

  await suite.test('Revocation takes effect on the next read with the same session', async () => {
    assert.equal(expectStatus(await revoke(adminToken, groupA, learner.id), 200, 'Revoke within Group A'), true);
    assert.equal(expectStatus(await revoke(adminToken, groupA, learner.id), 200, 'Retry the revocation'), false);
    assert.deepEqual(await readCommunities(learnerToken), [groupB]);
    assert.deepEqual(await readRoster(learnerToken, groupA), []);
    assert.deepEqual((await readRoster(learnerToken, groupB)).map(({ user_id }) => user_id), [learner.id]);
    const revoked = (await readRoster(adminToken, groupA)).find(({ user_id }) => user_id === learner.id);
    assert.ok(revoked?.revoked_at, 'Admin roster reports the revocation timestamp');
    expectStatus(await request('/auth/v1/user', { token: learnerToken }), 200, 'Auth session still applies outside Group A');
  });

  await suite.test('Invitation management is group-scoped and invitation rows stay private', async () => {
    const inviteBody = { p_community_id: groupB, p_email: outsider.credentials.email };
    expectDenied(await request(issueInvite, { method: 'POST', body: inviteBody }), 401, 'Guest cannot issue');
    expectDenied(await request(issueInvite, {
      method: 'POST', body: inviteBody, token: adminToken
    }), 403, 'An admin of Group A is only a learner in Group B');
    expectStatus(await request(issueInvite, {
      method: 'POST', token: otherAdminToken, body: { ...inviteBody, p_expires_in_seconds: 604801 }
    }), 400, 'Reject validity longer than seven days');

    const pending = await issueInvitation(otherAdminToken, groupB, outsider.credentials.email);
    expectDenied(await cancelInvitation(adminToken, groupB, pending.invite_id), 403, 'Cannot cancel as a learner');
    assert.equal(expectStatus(await cancelInvitation(adminToken, groupA, pending.invite_id), 200, 'Wrong group invite ID'), false);
    expectDenied(await redeemInvitation(undefined, pending.token), 401, 'Guest cannot redeem');
    expectStatus(await request('/rest/v1/community_invites', {
      token: otherAdminToken, headers: { 'Accept-Profile': 'satsang_private' }
    }), 406, 'Invitation rows are outside the Data API');
    assert.equal(expectStatus(await redeemInvitation(learnerToken, pending.token), 200, 'Wrong email cannot redeem'), null);
    assert.equal(expectStatus(await cancelInvitation(otherAdminToken, groupB, pending.invite_id), 200, 'Admin cancels invite'), true);
    assert.equal(expectStatus(await cancelInvitation(otherAdminToken, groupB, pending.invite_id), 200, 'Repeat cancellation'), false);
    assert.equal(expectStatus(await redeemInvitation(outsiderToken, pending.token), 200, 'Cancelled invite cannot be used'), null);
  });

  await suite.test('Concurrent invitation calls create one learner membership and allow a safe retry', async () => {
    const [first, second] = await Promise.all([
      issueInvitation(adminToken, groupA, ` ${outsider.credentials.email.toUpperCase()} `),
      issueInvitation(adminToken, groupA, outsider.credentials.email)
    ]);
    const joins = await Promise.all([redeemInvitation(outsiderToken, first.token), redeemInvitation(outsiderToken, second.token)]);
    const outcomes = joins.map((join) => expectStatus(join, 200, 'Redeem as the invited account'));
    assert.equal(outcomes.filter((group) => group === groupA).length, 1);
    assert.equal(outcomes.filter((group) => group === null).length, 1);
    const winner = outcomes[0] === groupA ? first : second;
    assert.equal(expectStatus(await redeemInvitation(outsiderToken, winner.token), 200, 'Retry accepted code'), groupA);
    assert.equal(expectStatus(await cancelInvitation(adminToken, groupA, winner.invite_id), 200, 'Accepted invite cannot be cancelled'), false);
    assert.deepEqual(await readCommunities(outsiderToken), [groupA]);
    assert.deepEqual(await readRoster(outsiderToken, groupA), [
      { user_id: outsider.id, roles: ['learner'], revoked_at: null }
    ]);

    assert.equal(expectStatus(await revoke(adminToken, groupA, outsider.id), 200, 'Revoke admitted learner'), true);
    assert.equal(expectStatus(await redeemInvitation(outsiderToken, winner.token), 200, 'Accepted code cannot restore revoked access'), null);
    const fresh = await issueInvitation(adminToken, groupA, outsider.credentials.email);
    assert.equal(expectStatus(await redeemInvitation(outsiderToken, fresh.token), 200, 'Fresh invite cannot bypass prior revocation'), null);
    assert.deepEqual(await readCommunities(outsiderToken), []);
  });

  await suite.test('Expired codes and pending invitations from revoked admins cannot be used', async () => {
    const expired = await issueInvitation(otherAdminToken, groupB, outsider.credentials.email, 1);
    await delay(Math.max(0, Date.parse(expired.expires_at) - Date.now()) + 100);
    assert.equal(expectStatus(await redeemInvitation(outsiderToken, expired.token), 200, 'Reject expired code'), null);
    assert.equal(expectStatus(await redeemInvitation(outsiderToken, 'invalid-code'), 200, 'Reject malformed code'), null);

    // Grant a second admin only for this test so the first admin can revoke them.
    expectStatus(await serviceRequest(memberships, 'POST', [
      membership(groupA, otherAdmin, ['admin'])
    ]), 201, 'Provision a second admin in Group A');
    // Use a new invitee so membership revocation cannot mask the issuer check.
    const invitee = await createIdentity();
    const inviteeToken = await signIn(invitee);
    const pending = await issueInvitation(otherAdminToken, groupA, invitee.credentials.email);
    assert.equal(expectStatus(await revoke(adminToken, groupA, otherAdmin.id), 200, 'Revoke issuing admin'), true);
    assert.equal(expectStatus(await redeemInvitation(inviteeToken, pending.token), 200, 'Reject code from revoked admin'), null);
    assert.deepEqual(await readCommunities(inviteeToken), []);
    assert.deepEqual(await readCommunities(otherAdminToken), [groupB]);
  });

  await suite.test('Cancellation and redemption cannot both win', async () => {
    const pending = await issueInvitation(otherAdminToken, groupB, outsider.credentials.email);
    const [cancel, join] = await Promise.all([
      cancelInvitation(otherAdminToken, groupB, pending.invite_id),
      redeemInvitation(outsiderToken, pending.token)
    ]);
    const cancelled = expectStatus(cancel, 200, 'Concurrent cancellation returns its outcome');
    const joined = expectStatus(join, 200, 'Concurrent redemption returns its outcome');
    assert.equal(typeof cancelled, 'boolean');
    assert.equal(joined, cancelled ? null : groupB);
    assert.deepEqual(await readCommunities(outsiderToken), cancelled ? [] : [groupB]);
  });

  await suite.test('the Satsang client signs in, joins by code, refreshes access, and signs out', async (t) => {
    const settings = { url: apiUrl.href, publishableKey: publicKey };
    assert.throws(() => createCommunityClient({ ...settings, publishableKey: serviceKey }, true), /publishable key/);
    assert.equal(createCommunityClient(settings), null);
    const client = createCommunityClient(settings, true);
    assert.ok(client);
    t.after(() => client.auth.signOut({ scope: 'local' }));

    const invitee = await createIdentity();
    assert.equal((await client.auth.signInWithPassword(invitee.credentials)).error, null);
    assert.deepEqual(await listPrivateGroups(client), []);
    assert.equal(await joinPrivateGroup(client, 'short-code'), 'invalid');

    const wrongInvite = await issueInvitation(adminToken, groupA, 'different@example.com');
    assert.equal(await joinPrivateGroup(client, wrongInvite.token), 'unavailable');
    const invite = await issueInvitation(adminToken, groupA, invitee.credentials.email);
    assert.equal(await joinPrivateGroup(client, ` ${invite.token.toUpperCase()} `), 'joined');
    assert.deepEqual(await listPrivateGroups(client), [{ id: groupA, name: 'Synthetic Group A' }]);
    assert.equal(expectStatus(await revoke(adminToken, groupA, invitee.id), 200, 'Revoke the app account'), true);
    assert.deepEqual(await listPrivateGroups(client), []);

    const restartedClient = createCommunityClient(settings, true);
    assert.equal((await restartedClient.auth.getSession()).data.session, null);
    assert.equal((await client.auth.signOut({ scope: 'local' })).error, null);
    assert.equal((await client.auth.getSession()).data.session, null);
    await assert.rejects(() => listPrivateGroups(client));
  });

  await suite.test('upcoming sessions use server time and active membership', async (t) => {
    const sessionPath = '/rest/v1/community_sessions';
    const upcoming = '/rest/v1/rpc/upcoming_community_sessions';
    const sessionReader = await createIdentity();
    expectStatus(await serviceRequest(memberships, 'POST', [
      membership(groupA, sessionReader, ['learner']),
      membership(groupB, sessionReader, ['learner']),
    ]), 201, 'Give the session test user membership in two groups');

    const hour = 3_600_000;
    const firstStart = Date.now() + hour;
    const first = {
      id: randomUUID(), community_id: groupA, title: 'First session',
      starts_at: new Date(firstStart - 8 * hour).toISOString().replace('Z', '-08:00'),
    };
    const second = {
      id: randomUUID(), community_id: groupB, title: 'Second session',
      starts_at: new Date(firstStart + hour).toISOString(),
    };
    const past = {
      id: randomUUID(), community_id: groupA, title: 'Past session',
      starts_at: new Date(firstStart - 2 * hour).toISOString(),
    };
    expectStatus(await serviceRequest(sessionPath, 'POST', [second, past, first]), 201, 'Provision synthetic sessions');
    expectDenied(await request(sessionPath), 401, 'Guests cannot query sessions');
    expectDenied(await request(upcoming), 401, 'Guests cannot call the upcoming session function');
    expectDenied(await request(sessionPath, {
      method: 'POST', token: adminToken, body: { ...first, id: randomUUID() }
    }), 403, 'Mobile clients cannot directly create sessions');
    const visibleToOtherAdmin = expectStatus(await request(upcoming, { token: otherAdminToken }), 200, 'Read their schedule');
    assert.deepEqual(visibleToOtherAdmin.map(({ id }) => id), [second.id]);

    const client = createCommunityClient({ url: apiUrl.href, publishableKey: publicKey }, true);
    assert.ok(client);
    t.after(() => client.auth.signOut({ scope: 'local' }));
    assert.equal((await client.auth.signInWithPassword(sessionReader.credentials)).error, null);
    const listed = await listUpcomingSessions(client);
    assert.deepEqual(listed.map(({ id }) => id), [first.id, second.id]);
    assert.deepEqual(listed.map(({ community_name }) => community_name), ['Synthetic Group A', 'Synthetic Group B']);
    assert.equal(Date.parse(listed[0].starts_at), firstStart);

    assert.equal(expectStatus(await revoke(adminToken, groupA, sessionReader.id), 200, 'Revoke Group A membership'), true);
    assert.deepEqual((await listUpcomingSessions(client)).map(({ id }) => id), [second.id]);
  });
});
