CREATE TABLE public.pilot_access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 254),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  shop text NOT NULL CHECK (char_length(btrim(shop)) BETWEEN 2 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  invited_at timestamptz,
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT pilot_access_requires_invite_time CHECK (invited_at IS NOT NULL OR invited_by IS NULL)
);

ALTER TABLE public.pilot_access_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_access_requests FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.pilot_access_requests TO service_role;
CREATE INDEX pilot_access_requests_pending_created_at_idx
  ON public.pilot_access_requests (created_at) WHERE invited_at IS NULL;
