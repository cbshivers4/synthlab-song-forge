alter table public.musician_requests
  add column if not exists reply_body text,
  add column if not exists replied_at timestamptz;