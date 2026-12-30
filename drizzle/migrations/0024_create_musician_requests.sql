create table public.musician_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  email text not null,
  request_type text not null check (request_type in ('recording', 'collaboration')),
  project_name text not null default '',
  message text not null
);
create index musician_requests_created_at_idx on public.musician_requests (created_at desc);
grant select on public.musician_requests to authenticated;
grant all on public.musician_requests to service_role;
alter table public.musician_requests enable row level security;
create policy "founder can read musician requests" on public.musician_requests for select to authenticated using (public.has_role(auth.uid(), 'admin'));