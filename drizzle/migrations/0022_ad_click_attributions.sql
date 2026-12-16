CREATE TABLE public.ad_click_attributions (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  gclid text NOT NULL CHECK (char_length(gclid) BETWEEN 10 AND 512),
  captured_at timestamptz NOT NULL,
  reported_at timestamptz,
  reported_transaction text,
  report_attempts integer NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ad_click_attributions ENABLE ROW LEVEL SECURITY;
-- No policies: only server code using the service role reads or writes these rows.
REVOKE ALL ON public.ad_click_attributions FROM anon, authenticated;
GRANT ALL ON public.ad_click_attributions TO service_role;