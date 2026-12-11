ALTER TABLE public.founder_notification_prefs
  ADD COLUMN IF NOT EXISTS seen_logins_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS seen_accounts_at timestamptz NOT NULL DEFAULT now();