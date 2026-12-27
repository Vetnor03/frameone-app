create table public.remind_art_support_interest (
  email text primary key check (length(email) between 3 and 254),
  consent_at timestamptz not null default now()
);
alter table public.remind_art_support_interest enable row level security;
revoke all on public.remind_art_support_interest from public, anon, authenticated;
grant select, insert, update, delete on public.remind_art_support_interest to service_role;
