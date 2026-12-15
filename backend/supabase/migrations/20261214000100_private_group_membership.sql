BEGIN;

CREATE SCHEMA satsang_private;
REVOKE ALL ON SCHEMA satsang_private FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA satsang_private TO authenticated;

CREATE TYPE public.community_role AS ENUM ('learner', 'facilitator', 'curator', 'teacher', 'admin');

CREATE TABLE public.communities (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (length(btrim(name)) > 0)
);

CREATE TABLE public.community_memberships (
    community_id uuid NOT NULL REFERENCES public.communities (id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    roles public.community_role[] NOT NULL DEFAULT ARRAY['learner']::public.community_role[],
    joined_at timestamptz NOT NULL DEFAULT now(),
    revoked_at timestamptz,
    PRIMARY KEY (community_id, user_id),
    CHECK (CASE WHEN array_ndims(roles) = 1 THEN array_position(roles, NULL) IS NULL ELSE false END)
);

ALTER TABLE public.communities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_memberships ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.communities, public.community_memberships FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.communities, public.community_memberships TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.communities, public.community_memberships TO service_role;

-- Read only the caller's active roles. Running as the table owner avoids policy recursion.
CREATE FUNCTION satsang_private.active_community_roles(p_community_id uuid)
RETURNS public.community_role[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT membership.roles
    FROM public.community_memberships AS membership
    WHERE membership.community_id = p_community_id
      AND membership.user_id = (SELECT auth.uid())
      AND membership.revoked_at IS NULL;
$$;

REVOKE ALL ON FUNCTION satsang_private.active_community_roles(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION satsang_private.active_community_roles(uuid) TO authenticated;

CREATE POLICY read_joined_communities ON public.communities
FOR SELECT TO authenticated
USING (satsang_private.active_community_roles(id) IS NOT NULL);

CREATE POLICY read_own_membership_or_admin_roster ON public.community_memberships
FOR SELECT TO authenticated
USING (
    (user_id = (SELECT auth.uid()) AND revoked_at IS NULL)
    OR 'admin'::public.community_role = ANY (satsang_private.active_community_roles(community_id))
);

CREATE FUNCTION satsang_private.revoke_community_member(p_community_id uuid, p_member_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    actor_id uuid := auth.uid();
BEGIN
    IF actor_id IS NULL OR actor_id = p_member_id OR NOT coalesce(
        'admin'::public.community_role = ANY (satsang_private.active_community_roles(p_community_id)),
        false
    ) THEN
        RAISE EXCEPTION 'Community membership change denied' USING ERRCODE = '42501';
    END IF;

    -- Serialize revocations within the group. Recheck the actor after obtaining the lock.
    PERFORM 1 FROM public.communities WHERE id = p_community_id FOR NO KEY UPDATE;
    PERFORM 1
    FROM public.community_memberships
    WHERE community_id = p_community_id
      AND user_id = actor_id
      AND revoked_at IS NULL
      AND 'admin'::public.community_role = ANY (roles)
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Community membership change denied' USING ERRCODE = '42501';
    END IF;

    UPDATE public.community_memberships
    SET revoked_at = clock_timestamp()
    WHERE community_id = p_community_id
      AND user_id = p_member_id
      AND revoked_at IS NULL;
    RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION satsang_private.revoke_community_member(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION satsang_private.revoke_community_member(uuid, uuid) TO authenticated;

-- PostgREST can expose the invoker wrapper while the privileged function stays in a private schema.
CREATE FUNCTION public.revoke_community_member(p_community_id uuid, p_member_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT satsang_private.revoke_community_member(p_community_id, p_member_id);
$$;

REVOKE ALL ON FUNCTION public.revoke_community_member(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_community_member(uuid, uuid) TO authenticated;

COMMIT;
