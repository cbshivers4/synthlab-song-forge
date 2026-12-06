CREATE TABLE public.my_presets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  scope text NOT NULL CHECK (char_length(scope) BETWEEN 1 AND 120),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.my_presets TO authenticated;
GRANT ALL ON public.my_presets TO service_role;
ALTER TABLE public.my_presets ENABLE ROW LEVEL SECURITY;
CREATE INDEX my_presets_user_scope ON public.my_presets (user_id, scope, created_at);
CREATE POLICY "Owners read their presets" ON public.my_presets FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Owners add their presets" ON public.my_presets FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners change their presets" ON public.my_presets FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners delete their presets" ON public.my_presets FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));