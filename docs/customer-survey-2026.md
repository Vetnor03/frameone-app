# Customer survey 2026
Shared URL: https://re-mind.no/survey. Do not distribute until preview and production smoke test pass.
- Enter the registered email on the first screen. Server normalizes it, checks the invite allowlist and completion state, then gives the browser a signed 24-hour survey ticket. No OTP, account, or email sent.
- A completed address cannot start another survey; an atomic conditional update stores exactly one response and reward even if two tabs submit simultaneously. A ticket cannot be changed to another email.
- This intentionally checks eligibility, not mailbox ownership. Someone who knows another invited address could answer first; never expose their answers, name, or private data. Start checks are rate-limited per hashed client IP; use the edge-provided Vercel address.
- Private RLS-protected Supabase table public.customer_survey_2026. Review completed_at, answers, complimentary_passepartout_earned_at and complimentary_passepartout_redeemed_at in the dashboard. Redemption is a future checkout/manual fulfillment task.
- Before outreach, review consent and opt-outs. The founder was excluded from the initial snapshot. Use an explicitly approved test entry for end-to-end testing. No invitation emails are sent by this PR.
- Pricing is hypothetical; expected price precedes anchored questions. Actual pilot photos and shared Connect catalogue.
- QA: check unknown, case-normalized, eligible and completed addresses, invalid/tampered/expired tickets, rate limits, concurrent submissions and reward consistency. Verify mobile photos and navigation.
