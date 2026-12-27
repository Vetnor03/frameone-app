create table public.remind_art_interest (
  email text primary key check (length(email) between 3 and 254),
  size text not null check (size in ('28,5″', '40,5″')),
  price_nok integer not null check (price_nok > 0),
  intent text not null check (intent in ('yes','maybe','no')),
  consent_at timestamptz not null default now()
);
alter table public.remind_art_interest enable row level security;
revoke all on public.remind_art_interest from public, anon, authenticated;
grant select, insert, update, delete on public.remind_art_interest to service_role;
