SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000006';
CALL test.check_denied('concurrently revoked admin cannot revoke the first',
    'SELECT public.revoke_community_member(test.id(100), test.id(1))');
SELECT test.check_passed('revoked admin lost group access', (SELECT count(*) = 0 FROM public.communities));
SELECT test.check_passed('revoked admin lost roster access', (SELECT count(*) = 0 FROM public.community_memberships));
RESET ROLE;

SELECT test.check_passed('first admin retained access', (
    SELECT revoked_at IS NULL FROM public.community_memberships WHERE community_id = test.id(100) AND user_id = test.id(1)
));
