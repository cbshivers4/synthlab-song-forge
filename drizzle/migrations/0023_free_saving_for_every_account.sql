-- SYNCLAB is free (owner's decision, Dec 28 2026): saving no longer needs a trial or plan.
-- Ownership and sharing are still enforced by the cloud_projects policies that call this.
-- AI tools are unchanged (can_use_ai_tools / has_premium_plan).
CREATE OR REPLACE FUNCTION public.can_save_projects(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT _user_id IS NOT NULL;
$function$;

GRANT EXECUTE ON FUNCTION public.can_save_projects(uuid) TO anon, authenticated, service_role;