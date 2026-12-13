CREATE OR REPLACE FUNCTION public.has_premium_plan(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = _user_id
        AND u.email_confirmed_at IS NOT NULL
        AND lower(u.email) IN ('christophershivers@synclabsapp.com', 'cbshivers@gmail.com')
    )
    OR EXISTS (
      SELECT 1 FROM public.subscriptions s
      WHERE s.user_id = _user_id
        AND s.environment = 'live'
        AND s.price_id IN ('synclab_premium_monthly', 'synclab_premium_yearly')
        AND (
          (s.status IN ('active', 'trialing', 'past_due') AND (s.current_period_end IS NULL OR s.current_period_end > now()))
          OR (s.status = 'canceled' AND s.current_period_end > now())
        )
    );
$$;

REVOKE ALL ON FUNCTION public.has_premium_plan(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_premium_plan(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_use_ai_tools()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT auth.uid() IS NOT NULL AND public.has_premium_plan(auth.uid());
$$;