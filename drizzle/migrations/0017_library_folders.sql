CREATE TABLE public.library_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, name)
);
GRANT SELECT, INSERT, DELETE ON public.library_folders TO authenticated;
GRANT ALL ON public.library_folders TO service_role;
ALTER TABLE public.library_folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own library folders select" ON public.library_folders FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own library folders insert" ON public.library_folders FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own library folders delete" ON public.library_folders FOR DELETE TO authenticated USING (auth.uid() = user_id);