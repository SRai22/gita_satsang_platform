BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
SELECT test.check_passed('first admin revokes the second', public.revoke_community_member(test.id(100), test.id(6)));
RESET ROLE;

-- Signal the runner only after the first session holds the group lock.
\o :ready_file
SELECT 'ready';
\o

DO $$
BEGIN
    FOR attempt IN 1..100 LOOP
        PERFORM pg_stat_clear_snapshot();
        IF EXISTS (
            SELECT 1 FROM pg_stat_activity
            WHERE application_name = 'community-revoke-second'
              AND pg_backend_pid() = ANY (pg_blocking_pids(pid))
        ) THEN
            RETURN;
        END IF;
        PERFORM pg_sleep(0.05);
    END LOOP;
    RAISE EXCEPTION 'The second revocation did not wait for the first';
END;
$$;
COMMIT;
