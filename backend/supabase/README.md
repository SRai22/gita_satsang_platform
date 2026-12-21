# Community backend

The [private group migration](migrations/20261214000100_private_group_membership.sql) defines communities and memberships with multiple roles. Active members can read their groups and their own membership. Active admins can also read their group's roster, including revocations. Initial group and admin provisioning requires the service role, which must stay on the server.

An authenticated admin can call `revoke_community_member(p_community_id, p_member_id)` for another member of the same group. The call returns `true` when it revokes an active membership and `false` when the membership is already revoked or absent. The next authorized read excludes the revoked group even if the user still has a valid session. Other memberships are unaffected. The internal functions live in `satsang_private`. Keep this schema out of the Supabase Data API's exposed schemas.

## Invite-only membership

The [invitations migration](migrations/20261214000200_private_group_invites.sql) adds three RPCs for signed-in clients.

| RPC | Result |
| --- | --- |
| `issue_community_invite(p_community_id, p_email, p_expires_in_seconds?)` | An active admin in the group receives one row with the invite ID, code, and expiry. Codes default to seven days and can have a shorter expiry. |
| `cancel_community_invite(p_community_id, p_invite_id)` | An active admin in the group receives `true` when an unused, unexpired invitation is cancelled. A repeated cancellation returns `false`. |
| `redeem_community_invite(p_token)` | The signed-in account with the matching confirmed email joins as a learner and receives the group ID. An unavailable code returns `null`. The same account can retry an accepted code while its membership is active. |

Share a code privately and send it in the redemption POST body. Only the issue response contains the original code. The database stores a SHA-256 digest in a private table. Redemption preserves existing membership roles and revoked memberships. A pending code can be redeemed only while its issuer still has admin rights in that group.

Keep Supabase Auth **Confirm email** enabled for the email/password provider and use verified email identities for onboarding. The local runner enables confirmation and provisions only synthetic confirmed users. Invite delivery remains pending. [Supabase Auth settings](https://supabase.com/docs/guides/auth/general-configuration)

## Upcoming sessions

The [upcoming sessions migration](migrations/20261214000300_upcoming_sessions.sql) lets a signed-in member call `upcoming_community_sessions()` to see up to 25 upcoming sessions across their active groups. The server filters by the current time and sorts by start time. A membership revocation takes effect on the next read. The app displays the start time in the phone's time zone.

For a local smoke test, use a trusted connection to the local demo to insert a row into `community_sessions` with the demo group's `community_id`, a sample `title`, and a future `starts_at` with an explicit UTC offset. The service role can write the schedule. The app uses only the publishable key and the signed-in member's session. [Upcoming sessions smoke test](../../docs/TESTING.md#upcoming-satsang-sessions)

## Connect the mobile app

Before starting Expo or building a connected APK, set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the URL and publishable key of a project with the community migrations applied. The release app connects over HTTPS. With neither variable set, the demo still opens and explains that private groups need a connection. The build rejects service and secret keys. [Supabase publishable keys](https://supabase.com/docs/guides/getting-started/api-keys)

For a local handset test, start a local Supabase project with these migrations. Read the local gateway port and publishable key from its CLI status. Export the gateway port as `GATEWAY_PORT` and the key as `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. With the phone connected over USB, reverse the device port to the gateway and launch the Android debug build from the repository root.

```bash
adb reverse tcp:54321 "tcp:$GATEWAY_PORT"
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 npm run android
```

Use a confirmed test account and an invite issued to that email by a group admin. The app holds the session in memory. Fully quitting the app requires signing in again. Group names come from a live authorized request when the screen opens, the app returns to the foreground, a code is redeemed, or the user refreshes. [Device smoke test](../../docs/TESTING.md#satsang-membership)

### Standalone Android USB demo

Use a disposable native Supabase stack bound to the computer's loopback interface. Save the JSON output from `supabase stack start --output-format json` inside `.build` with user-only access. Seed the demo with `node apps/mobile/tools/usb-demo/seed.cjs /path/to/stack.json`. The script saves a synthetic login and an unused invitation beside the stack JSON.

Build the demo with the host stack's publishable key and the phone-side loopback port. From `apps/mobile/android`, run the following with `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` already exported.

```bash
SATSANG_ANDROID_USB_DEMO=1 EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
  ./gradlew -I ../tools/usb-demo/android.gradle :app:assembleRelease
```

Use `adb reverse tcp:54321 "tcp:$GATEWAY_PORT"` with the port published by that local stack. Keep the stack running and the phone connected by USB while testing. The demo build permits cleartext traffic only to `127.0.0.1`. Its sign-in form is under **Satsang → Private groups · USB demo**. [Android network security configuration](https://developer.android.com/privacy-and-security/security-config)

## Local verification

With PostgreSQL 16 server and client binaries available, run this from the repository root.

```bash
bash backend/supabase/test-local.sh
```

Set `PG_BIN` to the directory containing `initdb`, `pg_ctl`, `postgres`, and `psql` if needed. The runner starts an isolated cluster with a private Unix socket, applies the migrations, and removes the cluster at exit. It uses test-only database roles and a stand-in for `auth.uid()`. It checks tenant isolation, restricted writes, concurrent admin revocation with two sessions, and rejection of an unconfirmed email at redemption.

## Supabase Auth and Data API tests

Run the HTTP integration suite from the repository root with Node.js 22.13+ and Supabase CLI 3.6.0.

```bash
bash backend/supabase/test-api.sh
```

Set `SUPABASE_CLI` to the executable path if it is outside your PATH. The runner uses the native runtime on supported Linux and Apple silicon hosts. On the first run, the CLI downloads service binaries. The runner applies the repository migrations to a fresh local stack, runs the tests over loopback, and destroys the stack on exit. It keeps the downloaded service cache under `.build/supabase-api`. The local run requires no Supabase account. [Supabase native runtime guide](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes)

The suite signs in synthetic users through Auth and checks tenant-scoped reads, admin permissions, and revocation with an existing session. Invitation scenarios cover confirmed recipient access, expired and cancelled codes, duplicate redemption, and requests that race to cancel or redeem a code. Session scenarios cover anonymous and cross-group access, restricted writes, past and future start times, and revocation.

See the [community specification](../../docs/COMMUNITY.md) and [privacy and security plan](../../docs/PRIVACY_SECURITY.md) for offline sync and pilot requirements.
