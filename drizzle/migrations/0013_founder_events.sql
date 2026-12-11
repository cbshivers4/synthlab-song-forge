CREATE TABLE public.founder_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  user_id uuid,
  name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  detail text NOT NULL DEFAULT '',
  dedupe_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX founder_events_created_at_idx ON public.founder_events (created_at DESC);
GRANT SELECT ON public.founder_events TO authenticated;
GRANT ALL ON public.founder_events TO service_role;
ALTER TABLE public.founder_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read founder events" ON public.founder_events
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
ALTER PUBLICATION supabase_realtime ADD TABLE public.founder_events;
ALTER TABLE public.founder_notification_prefs
  ADD COLUMN purchases boolean NOT NULL DEFAULT true,
  ADD COLUMN new_accounts boolean NOT NULL DEFAULT true;