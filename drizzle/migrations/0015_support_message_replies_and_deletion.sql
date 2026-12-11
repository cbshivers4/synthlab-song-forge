CREATE TABLE public.support_ticket_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  author_id uuid NOT NULL,
  body text NOT NULL CHECK (length(btrim(body)) > 0 AND length(body) <= 10000),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.support_ticket_replies TO authenticated;
GRANT ALL ON public.support_ticket_replies TO service_role;
ALTER TABLE public.support_ticket_replies ENABLE ROW LEVEL SECURITY;
CREATE INDEX support_ticket_replies_ticket_created_idx ON public.support_ticket_replies(ticket_id, created_at);
CREATE POLICY "sender and founder read replies" ON public.support_ticket_replies FOR SELECT TO authenticated USING (
  (select public.has_role((select auth.uid()), 'admin')) OR ticket_id IN (SELECT id FROM public.support_tickets WHERE user_id = (select auth.uid()))
);
CREATE POLICY "founder sends replies" ON public.support_ticket_replies FOR INSERT TO authenticated WITH CHECK (
  author_id = (select auth.uid()) AND (select public.has_role((select auth.uid()), 'admin'))
);
GRANT DELETE ON public.support_tickets TO authenticated;
CREATE POLICY "founder deletes messages" ON public.support_tickets FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));