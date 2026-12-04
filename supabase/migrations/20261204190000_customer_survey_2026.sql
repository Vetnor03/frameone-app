-- Private, email-verified customer research campaign. No public grants.
create table public.customer_survey_2026 (
 email text primary key check (email = lower(btrim(email))),
 invited_at timestamptz not null default now(),
 code_hash text,
 code_expires_at timestamptz,
 code_sent_at timestamptz,
 send_window_at timestamptz,
 send_count integer not null default 0,
 attempts integer not null default 0,
 answers jsonb,
 completed_at timestamptz,
 complimentary_passepartout_earned_at timestamptz,
 complimentary_passepartout_redeemed_at timestamptz,
 constraint survey_completion_consistency check (
 (completed_at is null and answers is null and complimentary_passepartout_earned_at is null)
 or (completed_at is not null and answers is not null and complimentary_passepartout_earned_at is not null)),
 constraint survey_redemption_consistency check (complimentary_passepartout_redeemed_at is null or complimentary_passepartout_earned_at is not null)
);
alter table public.customer_survey_2026 enable row level security;
revoke all on public.customer_survey_2026 from public, anon, authenticated;
grant select, insert, update, delete on public.customer_survey_2026 to service_role;

-- Eligibility is not permission to send marketing email. Review recipients separately.
insert into public.customer_survey_2026(email)
select email from (
 select lower(btrim(email)) as email from public.waitlist_signups
 union select lower(btrim(email)) from public.pilot_applications
 union select lower(btrim(email)) from public.newsletter_subscribers where unsubscribed_at is null
) s where email is not null and email <> '' and email <> 'vetlecn@live.no'
on conflict do nothing;

create function public.customer_survey_issue_code(p_email text, p_hash text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
 update public.customer_survey_2026
 set code_hash=p_hash, code_expires_at=now()+interval '15 minutes',
 code_sent_at=now(), attempts=0,
 send_count=case when send_window_at > now()-interval '1 day' then send_count+1 else 1 end,
 send_window_at=case when send_window_at > now()-interval '1 day' then send_window_at else now() end
 where email=p_email
 and (code_sent_at is null or code_sent_at <= now()-interval '60 seconds')
 and (send_window_at is null or send_window_at <= now()-interval '1 day' or send_count < 5);
 return found;
end; $$;

create function public.customer_survey_complete(p_email text,p_hash text,p_answers jsonb)
returns text language plpgsql security invoker set search_path = '' as $$
declare respondent public.customer_survey_2026%rowtype;
begin
 select * into respondent from public.customer_survey_2026 where email=p_email for update;
 if not found or respondent.code_hash is null or respondent.code_expires_at <= now()
 or respondent.attempts >= 5 then return 'invalid'; end if;
 if respondent.code_hash <> p_hash then
 update public.customer_survey_2026 set attempts=attempts+1 where email=p_email;
 return 'invalid';
 end if;
 if respondent.completed_at is not null then
 update public.customer_survey_2026 set code_hash=null,code_expires_at=null where email=p_email;
 return 'already_completed';
 end if;
 update public.customer_survey_2026 set answers=p_answers, completed_at=now(),
 complimentary_passepartout_earned_at=now(), code_hash=null,code_expires_at=null
 where email=p_email;
 return 'completed';
end; $$;
revoke all on function public.customer_survey_issue_code(text,text) from public, anon, authenticated;
revoke all on function public.customer_survey_complete(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.customer_survey_issue_code(text,text) to service_role;
grant execute on function public.customer_survey_complete(text,text,jsonb) to service_role;
