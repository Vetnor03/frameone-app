-- Per-device last issued News ordering. Only the service role may access it.
create table if not exists public.device_news_rotation (
  device_id text not null references public.devices(device_id) on delete cascade,
  feed text not null check (feed in ('top', 'latest')),
  ids jsonb not null check (jsonb_typeof(ids) = 'array' and jsonb_array_length(ids) between 1 and 14),
  advanced_at timestamptz not null,
  revision integer not null default 1 check (revision > 0),
  primary key (device_id, feed)
);
alter table public.device_news_rotation enable row level security;
revoke all on public.device_news_rotation from public, anon, authenticated;
grant select, insert, update, delete on public.device_news_rotation to service_role;
