CREATE TABLE public.platform_admins (
  user_id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.platform_admins FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.platform_admins TO service_role;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.platform_admins IS 'LavaFlow platform operators. Service-role only; never a tenant role.';

CREATE TABLE public.pilot_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('problema','sugestao','pesquisa')),
  route text NOT NULL DEFAULT '' CHECK (char_length(route) <= 200),
  message text NOT NULL DEFAULT '' CHECK (char_length(message) <= 2000),
  score integer CHECK (score IS NULL OR (score BETWEEN 0 AND 10)),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind = 'pesquisa' AND score IS NOT NULL OR kind <> 'pesquisa' AND char_length(btrim(message)) >= 3)
);
GRANT SELECT, INSERT ON public.pilot_feedback TO authenticated;
GRANT ALL ON public.pilot_feedback TO service_role;
ALTER TABLE public.pilot_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY pilot_feedback_insert_own ON public.pilot_feedback FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND owner_id = public.current_owner_id());
CREATE POLICY pilot_feedback_select_own ON public.pilot_feedback FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND owner_id = public.current_owner_id());
CREATE INDEX pilot_feedback_owner_created_idx ON public.pilot_feedback (owner_id, created_at DESC);