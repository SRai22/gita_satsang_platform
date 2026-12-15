# Community backend

The [private group migration](migrations/20261214000100_private_group_membership.sql) defines communities and memberships with multiple roles. Active members can read their groups and their own membership. Active admins can also read their group's roster, including revocations. Group and membership provisioning requires the service role, which must stay on the server. The mobile app has no community sign-in flow yet.

An authenticated admin can call `revoke_community_member(p_community_id, p_member_id)` for another member of the same group. The call returns `true` when it revokes an active membership and `false` when the membership is already revoked or absent. The next authorized read excludes the revoked group even if the user still has a valid session. Other memberships are unaffected. The internal functions live in `satsang_private`. Keep this schema out of the Supabase Data API's exposed schemas.

## Local verification

With PostgreSQL 16 server and client binaries available, run this from the repository root.

```bash
bash backend/supabase/test-local.sh
```

Set `PG_BIN` to the directory containing `initdb`, `pg_ctl`, `postgres`, and `psql` if needed. The runner starts an isolated cluster with a private Unix socket, applies the saved migration, and removes the cluster at exit. It uses test-only database roles and a stand-in for `auth.uid()`. It checks tenant isolation, restricted writes, multiple roles, and concurrent admin revocation with two sessions.

Supabase Auth and Data API integration, invite onboarding and offline sync still need implementation and verification before the pilot. See the [community specification](../../docs/COMMUNITY.md) and [privacy and security plan](../../docs/PRIVACY_SECURITY.md).
