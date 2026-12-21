INSERT INTO auth.users (id, email) VALUES (test.id(7), 'invited@example.test');

SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
SELECT token AS invite_token, invite_id
FROM public.issue_community_invite(test.id(100), ' INVITED@example.test ')
\gset
CALL test.check_denied('authenticated cannot read invitation rows',
    'SELECT * FROM satsang_private.community_invites');
RESET ROLE;

SELECT test.check_passed('invite persists a digest and a normalized email', (
    SELECT token_hash = sha256(convert_to(:'invite_token', 'UTF8')) AND octet_length(token_hash) = 32
        AND invitee_email = 'invited@example.test'
    FROM satsang_private.community_invites WHERE id = :'invite_id'
));

SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000007';
SELECT test.check_passed('unconfirmed email cannot redeem with a session', public.redeem_community_invite(:'invite_token') IS NULL);
SELECT test.check_passed('unconfirmed user does not join', (SELECT count(*) = 0 FROM public.communities));
RESET ROLE;

UPDATE auth.users SET email_confirmed_at = clock_timestamp() WHERE id = test.id(7);

SET ROLE authenticated;
SELECT test.check_passed('confirmed email can use the same unconsumed invite',
    public.redeem_community_invite(:'invite_token') = test.id(100));
RESET ROLE;
