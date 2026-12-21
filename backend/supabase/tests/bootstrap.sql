-- Test-only stand-ins for Supabase's database roles and the authenticated request subject.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz);

CREATE FUNCTION auth.uid()
RETURNS uuid LANGUAGE sql STABLE
SET search_path = ''
AS $$
    SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

-- Model Supabase projects that automatically grant access to new public objects.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;

CREATE SCHEMA test;
GRANT USAGE ON SCHEMA test TO anon, authenticated, service_role;

CREATE FUNCTION test.id(number integer)
RETURNS uuid LANGUAGE sql IMMUTABLE
AS $$
    SELECT lpad(number::text, 32, '0')::uuid;
$$;

CREATE FUNCTION test.check_passed(description text, passed boolean)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF passed IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Check failed: %', description;
    END IF;
END;
$$;

CREATE PROCEDURE test.check_denied(description text, statement text)
LANGUAGE plpgsql AS $$
BEGIN
    BEGIN
        EXECUTE statement;
    EXCEPTION WHEN insufficient_privilege THEN
        RETURN;
    END;
    RAISE EXCEPTION 'Expected permission denial: %', description;
END;
$$;
