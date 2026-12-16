CREATE TABLE public.geo_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused','ended')),
  audience text NOT NULL DEFAULT 'producers',
  headline text NOT NULL DEFAULT '',
  subheadline text NOT NULL DEFAULT '',
  place_types text[] NOT NULL DEFAULT '{}',
  zones jsonb NOT NULL DEFAULT '[]'::jsonb,
  starts_on date,
  ends_on date,
  budget_cents integer NOT NULL DEFAULT 0 CHECK (budget_cents >= 0),
  goal_kind text NOT NULL DEFAULT 'signups',
  goal_target integer NOT NULL DEFAULT 0 CHECK (goal_target >= 0),
  notes text NOT NULL DEFAULT '',
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.geo_campaigns TO authenticated;
GRANT ALL ON public.geo_campaigns TO service_role;
ALTER TABLE public.geo_campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage geo campaigns" ON public.geo_campaigns FOR ALL TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.geo_touch_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER geo_campaigns_touch BEFORE UPDATE ON public.geo_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.geo_touch_updated_at();

CREATE TABLE public.geo_beacons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  protocol text NOT NULL DEFAULT 'ibeacon' CHECK (protocol IN ('ibeacon','eddystone')),
  beacon_uuid text NOT NULL,
  major integer NOT NULL DEFAULT 0 CHECK (major BETWEEN 0 AND 65535),
  minor integer NOT NULL DEFAULT 0 CHECK (minor BETWEEN 0 AND 65535),
  place_name text NOT NULL DEFAULT '',
  place_type text NOT NULL DEFAULT '',
  campaign_id uuid REFERENCES public.geo_campaigns(id) ON DELETE SET NULL,
  proximity text NOT NULL DEFAULT 'near' CHECK (proximity IN ('immediate','near','far')),
  active boolean NOT NULL DEFAULT true,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (beacon_uuid, major, minor)
);
CREATE INDEX geo_beacons_campaign_idx ON public.geo_beacons (campaign_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.geo_beacons TO authenticated;
GRANT ALL ON public.geo_beacons TO service_role;
ALTER TABLE public.geo_beacons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage geo beacons" ON public.geo_beacons FOR ALL TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.geo_campaign_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  campaign_id uuid REFERENCES public.geo_campaigns(id) ON DELETE CASCADE,
  beacon_id uuid REFERENCES public.geo_beacons(id) ON DELETE SET NULL,
  page text NOT NULL DEFAULT '',
  kind text NOT NULL CHECK (kind IN ('visit','cta','signup','beacon')),
  source text NOT NULL DEFAULT 'link',
  visitor_id text NOT NULL DEFAULT '',
  user_id uuid,
  city text NOT NULL DEFAULT '',
  region text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  dedupe_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX geo_events_campaign_time_idx ON public.geo_campaign_events (campaign_id, created_at DESC);
CREATE INDEX geo_events_time_idx ON public.geo_campaign_events (created_at DESC);
CREATE INDEX geo_events_visitor_idx ON public.geo_campaign_events (visitor_id);
CREATE INDEX geo_events_beacon_idx ON public.geo_campaign_events (beacon_id);
GRANT SELECT ON public.geo_campaign_events TO authenticated;
GRANT ALL ON public.geo_campaign_events TO service_role;
ALTER TABLE public.geo_campaign_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read geo events" ON public.geo_campaign_events FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.geo_marketing_report(_from timestamptz, _to timestamptz, _tz text DEFAULT 'UTC')
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  result jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  WITH ev AS (
    SELECT * FROM public.geo_campaign_events WHERE created_at >= _from AND created_at < _to
  ),
  su AS (
    SELECT DISTINCT ON (user_id) campaign_id, page, user_id, city, region, country
    FROM ev WHERE kind = 'signup' AND user_id IS NOT NULL ORDER BY user_id, created_at
  ),
  su2 AS (
    SELECT su.*,
      (EXISTS (SELECT 1 FROM public.free_access_trials f WHERE f.user_id = su.user_id)
        OR EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.user_id = su.user_id
                   AND s.environment = 'live' AND s.status = 'trialing')) AS trial,
      EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.user_id = su.user_id
              AND s.environment = 'live' AND s.status IN ('active','past_due')) AS paid
    FROM su
  ),
  traffic AS (
    SELECT campaign_id, page,
      count(*) FILTER (WHERE kind = 'visit') AS visits,
      count(*) FILTER (WHERE kind = 'visit' AND source = 'qr') AS scans,
      count(DISTINCT visitor_id) FILTER (WHERE kind = 'visit') AS visitors,
      count(*) FILTER (WHERE kind = 'cta') AS cta
    FROM ev GROUP BY 1, 2
  ),
  conv AS (
    SELECT campaign_id, page, count(*) AS signups,
      count(*) FILTER (WHERE trial) AS trials, count(*) FILTER (WHERE paid) AS paid
    FROM su2 GROUP BY 1, 2
  ),
  rows_ AS (
    SELECT coalesce(t.campaign_id, c.campaign_id) AS campaign_id,
      coalesce(t.page, c.page) AS page,
      coalesce(t.visits, 0) AS visits, coalesce(t.scans, 0) AS scans,
      coalesce(t.visitors, 0) AS visitors, coalesce(t.cta, 0) AS cta,
      coalesce(c.signups, 0) AS signups, coalesce(c.trials, 0) AS trials, coalesce(c.paid, 0) AS paid
    FROM traffic t FULL JOIN conv c
      ON t.campaign_id IS NOT DISTINCT FROM c.campaign_id AND t.page = c.page
  ),
  places AS (
    SELECT p.city, p.region, p.country, p.visits, p.scans,
      coalesce(s.signups, 0) AS signups, coalesce(s.trials, 0) AS trials, coalesce(s.paid, 0) AS paid
    FROM (
      SELECT city, region, country, count(*) AS visits,
        count(*) FILTER (WHERE source = 'qr') AS scans
      FROM ev WHERE kind = 'visit' GROUP BY 1, 2, 3
    ) p
    LEFT JOIN (
      SELECT city, region, country, count(*) AS signups,
        count(*) FILTER (WHERE trial) AS trials, count(*) FILTER (WHERE paid) AS paid
      FROM su2 GROUP BY 1, 2, 3
    ) s USING (city, region, country)
    ORDER BY p.visits DESC LIMIT 200
  ),
  daily AS (
    SELECT to_char(date_trunc('day', created_at AT TIME ZONE _tz), 'YYYY-MM-DD') AS day,
      campaign_id,
      count(*) FILTER (WHERE kind = 'visit') AS visits,
      count(*) FILTER (WHERE kind = 'visit' AND source = 'qr') AS scans,
      count(*) FILTER (WHERE kind = 'signup') AS signups
    FROM ev GROUP BY 1, 2 ORDER BY 1
  )
  SELECT jsonb_build_object(
    'rows', coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM rows_ r), '[]'::jsonb),
    'places', coalesce((SELECT jsonb_agg(to_jsonb(p)) FROM places p), '[]'::jsonb),
    'daily', coalesce((SELECT jsonb_agg(to_jsonb(d)) FROM daily d), '[]'::jsonb)
  ) INTO result;
  RETURN result;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.geo_marketing_report(timestamptz, timestamptz, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.geo_marketing_report(timestamptz, timestamptz, text) TO authenticated, service_role;