ALTER TABLE public.support_ticket_replies
  ADD COLUMN IF NOT EXISTS attachments jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE POLICY "sender replies to own message" ON public.support_ticket_replies
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (select auth.uid())
    AND ticket_id IN (
      SELECT id FROM public.support_tickets WHERE user_id = (select auth.uid())
    )
  );