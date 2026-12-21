BEGIN;

CREATE TABLE public.community_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    community_id uuid NOT NULL REFERENCES public.communities (id) ON DELETE CASCADE,
    title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
    starts_at timestamptz NOT NULL CHECK (isfinite(starts_at))
);

CREATE INDEX community_sessions_by_start ON public.community_sessions (starts_at, id);

ALTER TABLE public.community_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.community_sessions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.community_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_sessions TO service_role;

CREATE POLICY active_members_read_sessions ON public.community_sessions
FOR SELECT TO authenticated
USING (satsang_private.active_community_roles(community_id) IS NOT NULL);

CREATE FUNCTION public.upcoming_community_sessions()
RETURNS TABLE (id uuid, community_id uuid, community_name text, title text, starts_at timestamptz)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT session.id, session.community_id, community.name, session.title, session.starts_at
    FROM public.community_sessions AS session
    JOIN public.communities AS community ON community.id = session.community_id
    WHERE session.starts_at >= statement_timestamp()
    ORDER BY session.starts_at, session.id
    LIMIT 25;
$$;

REVOKE ALL ON FUNCTION public.upcoming_community_sessions() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.upcoming_community_sessions() TO authenticated;

COMMIT;
