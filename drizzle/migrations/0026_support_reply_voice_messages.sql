ALTER TABLE public.support_ticket_replies ADD COLUMN audio_path text;

CREATE POLICY "support attachments: sender reads reply audio"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'support-attachments'
  AND (storage.foldername(name))[2] = 'replies'
  AND (storage.foldername(name))[3] IN (
    SELECT t.id::text FROM public.support_tickets t WHERE t.user_id = (SELECT auth.uid())
  )
);