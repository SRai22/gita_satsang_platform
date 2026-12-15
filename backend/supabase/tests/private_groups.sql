INSERT INTO auth.users (id) SELECT test.id(number) FROM generate_series(1, 6) AS number;

SET ROLE service_role;
INSERT INTO public.communities (id, name) VALUES (test.id(100), 'Group A'), (test.id(200), 'Group B');
INSERT INTO public.community_memberships (community_id, user_id, roles) VALUES
    (test.id(100), test.id(1), ARRAY['admin', 'facilitator']::public.community_role[]),
    (test.id(200), test.id(3), ARRAY['admin']::public.community_role[]),
    (test.id(100), test.id(6), ARRAY['admin']::public.community_role[]);
INSERT INTO public.community_memberships (community_id, user_id) VALUES
    (test.id(100), test.id(2)),
    (test.id(200), test.id(2)),
    (test.id(200), test.id(4));
RESET ROLE;

SET ROLE anon;
CALL test.check_denied('anonymous group read', 'SELECT * FROM public.communities');
CALL test.check_denied('anonymous roster read', 'SELECT * FROM public.community_memberships');
CALL test.check_denied('anonymous revocation', 'SELECT public.revoke_community_member(test.id(100), test.id(2))');
CALL test.check_denied('anonymous private helper access', 'SELECT satsang_private.active_community_roles(test.id(100))');
RESET ROLE;

SET ROLE authenticated;
SELECT test.check_passed('no subject means no groups', (SELECT count(*) = 0 FROM public.communities));
SELECT test.check_passed('no subject means no roster', (SELECT count(*) = 0 FROM public.community_memberships));
CALL test.check_denied('no subject cannot revoke', 'SELECT public.revoke_community_member(test.id(100), test.id(2))');

SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005';
SELECT test.check_passed('outsider cannot read groups', (SELECT count(*) = 0 FROM public.communities));
SELECT test.check_passed('outsider cannot read rosters', (SELECT count(*) = 0 FROM public.community_memberships));
CALL test.check_denied('outsider cannot revoke', 'SELECT public.revoke_community_member(test.id(100), test.id(2))');

SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
SELECT test.check_passed('learner reads both joined groups', (SELECT count(*) = 2 FROM public.communities));
SELECT test.check_passed('learner reads own active memberships', (
    SELECT count(*) = 2 AND bool_and(user_id = test.id(2) AND roles = ARRAY['learner']::public.community_role[])
    FROM public.community_memberships
));
CALL test.check_denied('learner cannot revoke group peers', 'SELECT public.revoke_community_member(test.id(100), test.id(1))');
CALL test.check_denied('private revocation function checks learner role too',
    'SELECT satsang_private.revoke_community_member(test.id(100), test.id(1))');
CALL test.check_denied('learner cannot promote themself',
    'UPDATE public.community_memberships SET roles = ARRAY[''admin'']::public.community_role[] WHERE user_id = test.id(2)');
CALL test.check_denied('learner cannot insert memberships',
    'INSERT INTO public.community_memberships (community_id, user_id) VALUES (test.id(100), test.id(5))');

SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
SELECT test.check_passed('admin sees only Group A', (SELECT count(*) = 1 AND bool_and(id = test.id(100)) FROM public.communities));
SELECT test.check_passed('multiple roles stay active', (
    SELECT roles = ARRAY['admin', 'facilitator']::public.community_role[]
    FROM public.community_memberships WHERE community_id = test.id(100) AND user_id = test.id(1)
));
SELECT test.check_passed('admin reads only their roster', (
    SELECT count(*) = 3 AND bool_and(community_id = test.id(100)) FROM public.community_memberships
));
CALL test.check_denied('admin cannot revoke across groups', 'SELECT public.revoke_community_member(test.id(200), test.id(2))');
CALL test.check_denied('admin cannot self-revoke', 'SELECT public.revoke_community_member(test.id(100), test.id(1))');
CALL test.check_denied('admin cannot delete memberships', 'DELETE FROM public.community_memberships WHERE user_id = test.id(2)');
CALL test.check_denied('admin cannot write group names', 'UPDATE public.communities SET name = ''Changed''');
CALL test.check_denied('admin cannot create groups', 'INSERT INTO public.communities (name) VALUES (''New group'')');
SELECT test.check_passed('admin can revoke a group member', public.revoke_community_member(test.id(100), test.id(2)));
SELECT test.check_passed('repeating a revocation returns false', NOT public.revoke_community_member(test.id(100), test.id(2)));
SELECT test.check_passed('user from another group is absent here', NOT public.revoke_community_member(test.id(100), test.id(4)));
SELECT test.check_passed('admin sees the revocation', (
    SELECT revoked_at IS NOT NULL FROM public.community_memberships WHERE community_id = test.id(100) AND user_id = test.id(2)
));

SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
SELECT test.check_passed('same subject has lost group access', (SELECT count(*) = 1 AND bool_and(id = test.id(200)) FROM public.communities));
SELECT test.check_passed('same subject retains the other membership', (
    SELECT count(*) = 1 AND bool_and(community_id = test.id(200) AND user_id = test.id(2)) FROM public.community_memberships
));
RESET ROLE;

SET ROLE service_role;
INSERT INTO public.community_memberships (community_id, user_id) VALUES (test.id(200), test.id(1));
RESET ROLE;

SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
SELECT test.check_passed('an admin can also be a learner in another group', (SELECT count(*) = 2 FROM public.communities));
SELECT test.check_passed('admin roster access does not carry across groups', (
    SELECT count(*) = 1 AND bool_and(user_id = test.id(1))
    FROM public.community_memberships WHERE community_id = test.id(200)
));
CALL test.check_denied('admin revocation rights do not carry to their learner group',
    'SELECT public.revoke_community_member(test.id(200), test.id(2))');
RESET ROLE;
