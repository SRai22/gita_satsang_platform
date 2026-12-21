BEGIN;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE satsang_private.community_invites (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    community_id uuid NOT NULL REFERENCES public.communities (id) ON DELETE CASCADE,
    issued_by uuid NOT NULL,
    invitee_email text NOT NULL,
    token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
    expires_at timestamptz NOT NULL,
    cancelled_at timestamptz,
    redeemed_by uuid,
    redeemed_at timestamptz,
    FOREIGN KEY (community_id, issued_by) REFERENCES public.community_memberships (community_id, user_id) ON DELETE CASCADE,
    FOREIGN KEY (community_id, redeemed_by) REFERENCES public.community_memberships (community_id, user_id) ON DELETE CASCADE,
    CHECK ((redeemed_by IS NULL) = (redeemed_at IS NULL)),
    CHECK (cancelled_at IS NULL OR redeemed_at IS NULL)
);

ALTER TABLE satsang_private.community_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON satsang_private.community_invites FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION satsang_private.lock_invite_admin(p_community_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    actor_id uuid := auth.uid();
BEGIN
    IF NOT coalesce('admin'::public.community_role = ANY (
        satsang_private.active_community_roles(p_community_id)
    ), false) THEN
        RAISE EXCEPTION 'Community invitation change denied' USING ERRCODE = '42501';
    END IF;

    -- Use the same group lock as membership revocation before checking current authority.
    PERFORM 1 FROM public.communities WHERE id = p_community_id FOR NO KEY UPDATE;
    PERFORM 1
    FROM public.community_memberships
    WHERE community_id = p_community_id AND user_id = actor_id AND revoked_at IS NULL
      AND 'admin'::public.community_role = ANY (roles)
    FOR SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Community invitation change denied' USING ERRCODE = '42501';
    END IF;
    RETURN actor_id;
END;
$$;

REVOKE ALL ON FUNCTION satsang_private.lock_invite_admin(uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION satsang_private.issue_community_invite(
    p_community_id uuid, p_email text, p_expires_in_seconds integer
)
RETURNS TABLE (invite_id uuid, token text, expires_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    actor_id uuid := satsang_private.lock_invite_admin(p_community_id);
    invite_email text := lower(btrim(p_email));
    issued_token text;
BEGIN
    IF invite_email IS NULL OR octet_length(invite_email) > 254 OR invite_email !~ '^[^@[:space:]]+@[^@[:space:]]+$'
       OR p_expires_in_seconds IS NULL OR p_expires_in_seconds NOT BETWEEN 1 AND 604800 THEN
        RAISE EXCEPTION 'Invalid invitation email or expiration' USING ERRCODE = '22023';
    END IF;

    issued_token := encode(extensions.gen_random_bytes(32), 'hex');
    RETURN QUERY
    INSERT INTO satsang_private.community_invites AS invite (
        community_id, issued_by, invitee_email, token_hash, expires_at
    )
    VALUES (
        p_community_id, actor_id, invite_email, sha256(convert_to(issued_token, 'UTF8')),
        clock_timestamp() + make_interval(secs => p_expires_in_seconds)
    )
    RETURNING invite.id, issued_token, invite.expires_at;
END;
$$;

CREATE FUNCTION satsang_private.cancel_community_invite(p_community_id uuid, p_invite_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM satsang_private.lock_invite_admin(p_community_id);
    UPDATE satsang_private.community_invites
    SET cancelled_at = clock_timestamp()
    WHERE community_id = p_community_id AND id = p_invite_id
      AND cancelled_at IS NULL AND redeemed_at IS NULL AND expires_at > clock_timestamp();
    RETURN FOUND;
END;
$$;

CREATE FUNCTION satsang_private.redeem_community_invite(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    actor_id uuid := auth.uid();
    actor_email text;
    invite_row satsang_private.community_invites%ROWTYPE;
BEGIN
    IF actor_id IS NULL OR p_token IS NULL OR p_token !~ '^[0-9a-f]{64}$' THEN
        RETURN NULL;
    END IF;

    SELECT lower(btrim(account.email)) INTO actor_email
    FROM auth.users AS account
    WHERE account.id = actor_id AND account.email_confirmed_at IS NOT NULL
    FOR SHARE;
    IF actor_email IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT invite.* INTO invite_row
    FROM satsang_private.community_invites AS invite
    WHERE invite.token_hash = sha256(convert_to(p_token, 'UTF8')) AND invite.invitee_email = actor_email;
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    -- Join, cancel, and revoke take the same group lock before altering this group's access.
    PERFORM 1 FROM public.communities WHERE id = invite_row.community_id FOR NO KEY UPDATE;
    SELECT invite.* INTO invite_row
    FROM satsang_private.community_invites AS invite
    WHERE invite.id = invite_row.id
    FOR UPDATE;
    IF NOT FOUND OR invite_row.cancelled_at IS NOT NULL THEN
        RETURN NULL;
    END IF;

    IF invite_row.redeemed_by = actor_id THEN
        -- Handle a retry after an accepted request without restoring revoked access.
        IF satsang_private.active_community_roles(invite_row.community_id) IS NOT NULL THEN
            RETURN invite_row.community_id;
        END IF;
        RETURN NULL;
    END IF;
    IF invite_row.redeemed_at IS NOT NULL OR invite_row.expires_at <= clock_timestamp() THEN
        RETURN NULL;
    END IF;

    PERFORM 1
    FROM public.community_memberships
    WHERE community_id = invite_row.community_id AND user_id = invite_row.issued_by AND revoked_at IS NULL
      AND 'admin'::public.community_role = ANY (roles)
    FOR SHARE;
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    INSERT INTO public.community_memberships (community_id, user_id)
    VALUES (invite_row.community_id, actor_id)
    ON CONFLICT (community_id, user_id) DO NOTHING;
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    UPDATE satsang_private.community_invites
    SET redeemed_by = actor_id, redeemed_at = clock_timestamp()
    WHERE id = invite_row.id;
    RETURN invite_row.community_id;
END;
$$;

REVOKE ALL ON FUNCTION
    satsang_private.issue_community_invite(uuid, text, integer),
    satsang_private.cancel_community_invite(uuid, uuid),
    satsang_private.redeem_community_invite(text)
FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION
    satsang_private.issue_community_invite(uuid, text, integer),
    satsang_private.cancel_community_invite(uuid, uuid),
    satsang_private.redeem_community_invite(text)
TO authenticated;

CREATE FUNCTION public.issue_community_invite(
    p_community_id uuid, p_email text, p_expires_in_seconds integer DEFAULT 604800
)
RETURNS TABLE (invite_id uuid, token text, expires_at timestamptz)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT * FROM satsang_private.issue_community_invite(p_community_id, p_email, p_expires_in_seconds);
$$;

CREATE FUNCTION public.cancel_community_invite(p_community_id uuid, p_invite_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT satsang_private.cancel_community_invite(p_community_id, p_invite_id);
$$;

CREATE FUNCTION public.redeem_community_invite(p_token text)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT satsang_private.redeem_community_invite(p_token);
$$;

REVOKE ALL ON FUNCTION
    public.issue_community_invite(uuid, text, integer),
    public.cancel_community_invite(uuid, uuid),
    public.redeem_community_invite(text)
FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION
    public.issue_community_invite(uuid, text, integer),
    public.cancel_community_invite(uuid, uuid),
    public.redeem_community_invite(text)
TO authenticated;

COMMIT;
