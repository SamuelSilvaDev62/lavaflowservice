-- Additive: no existing account is opted in, backfilled or blocked by this migration.
CREATE SCHEMA IF NOT EXISTS lavaflow_private;
REVOKE ALL ON SCHEMA lavaflow_private FROM PUBLIC, anon, authenticated;

CREATE TABLE lavaflow_private.terms_acceptances (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY (user_id, version)
);
ALTER TABLE lavaflow_private.terms_acceptances ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE lavaflow_private.terms_acceptances FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.lavaflow_current_terms(p_version text, p_accept boolean DEFAULT false)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  actor uuid := auth.uid();
BEGIN
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;
  IF p_version IS DISTINCT FROM '2026-12-12-v1' THEN
    RAISE EXCEPTION 'Terms version changed' USING ERRCODE = '22023';
  END IF;
  IF p_accept IS TRUE THEN
    INSERT INTO lavaflow_private.terms_acceptances (user_id, version)
    VALUES (actor, p_version)
    ON CONFLICT (user_id, version) DO NOTHING;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM lavaflow_private.terms_acceptances
    WHERE user_id = actor AND version = p_version
  );
END;
$function$;
REVOKE ALL ON FUNCTION public.lavaflow_current_terms(text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lavaflow_current_terms(text, boolean) TO authenticated;
