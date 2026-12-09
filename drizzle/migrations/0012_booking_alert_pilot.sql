-- Server-owned delivery credentials and per-booking alert metadata. No browser grants.
CREATE TABLE public.booking_push_devices (
  endpoint text PRIMARY KEY CHECK (length(endpoint) BETWEEN 16 AND 2048),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  p256dh text NOT NULL CHECK (length(p256dh) = 87),
  auth_secret text NOT NULL CHECK (length(auth_secret) = 22),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX booking_push_devices_by_owner ON public.booking_push_devices(owner_id, updated_at DESC);
--> statement-breakpoint
CREATE TABLE public.booking_alert_receipts (
  agendamento_id uuid PRIMARY KEY REFERENCES public.agendamentos(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  seen_at timestamptz NULL
);
--> statement-breakpoint
ALTER TABLE public.booking_push_devices ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.booking_alert_receipts ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.booking_push_devices, public.booking_alert_receipts FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.booking_push_devices TO service_role;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON public.booking_alert_receipts TO service_role;
--> statement-breakpoint
CREATE INDEX agendamentos_alert_pilot_idx ON public.agendamentos(owner_id, created_at DESC, id)
WHERE origem IN ('publico', 'google') AND status IN ('agendado', 'confirmado');
--> statement-breakpoint
CREATE FUNCTION public.get_unseen_booking_alerts(p_owner uuid, p_since timestamptz)
RETURNS TABLE(id uuid, dia date, hora time, status text, total bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT a.id, a.data_agendada, a.hora_agendada, a.status::text, count(*) OVER ()
  FROM public.agendamentos a
  WHERE a.owner_id = p_owner AND a.created_at >= p_since
    AND a.origem IN ('publico', 'google') AND a.status IN ('agendado', 'confirmado')
    AND NOT EXISTS (
      SELECT 1 FROM public.booking_alert_receipts r
      WHERE r.owner_id = p_owner AND r.agendamento_id = a.id AND r.seen_at IS NOT NULL
    )
  ORDER BY a.created_at DESC, a.id
  LIMIT 30;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.get_unseen_booking_alerts(uuid,timestamptz) FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.get_unseen_booking_alerts(uuid,timestamptz) TO service_role;
