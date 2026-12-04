-- Shared survey URL: simple allowlist check, no email verification or OTP.
create table public.customer_survey_start_limits (
 bucket text primary key,
 window_at timestamptz not null default now(),
 attempts integer not null default 1
);
alter table public.customer_survey_start_limits enable row level security;
revoke all on public.customer_survey_start_limits from public, anon, authenticated;
grant select, insert, update, delete on public.customer_survey_start_limits to service_role;
create function public.customer_survey_allow_start(p_bucket text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
 delete from public.customer_survey_start_limits where window_at < now()-interval '1 day';
 insert into public.customer_survey_start_limits(bucket) values(p_bucket)
 on conflict (bucket) do update set
 attempts=case when customer_survey_start_limits.window_at <= now()-interval '15 minutes' then 1 else least(customer_survey_start_limits.attempts+1,31) end,
 window_at=case when customer_survey_start_limits.window_at <= now()-interval '15 minutes' then now() else customer_survey_start_limits.window_at end
 returning attempts into n;
 return n<=30;
end; $$;
revoke all on function public.customer_survey_allow_start(text) from public, anon, authenticated;
grant execute on function public.customer_survey_allow_start(text) to service_role;
-- The obsolete OTP functions are no longer callable by the survey backend.
revoke execute on function public.customer_survey_issue_code(text,text) from service_role;
revoke execute on function public.customer_survey_complete(text,text,jsonb) from service_role;
