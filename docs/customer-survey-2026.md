# Customer survey 2026
Shared URL: https://re-mind.no/survey. Do not distribute until migration, preview, email verification and production smoke test pass. No invitation email is sent by this PR.
- Existing waitlist, pilot and active newsletter addresses are deduplicated at migration time. The founder address is excluded; use a separate explicitly approved test address for end-to-end testing.
- Email code is requested only on the final page; 15 minute expiry, 5 attempts per code, 5 sends per rolling day, 60 second cooldown. Unknown addresses receive the same HTTP response as eligible addresses.
- Answers and complimentary standard passepartout entitlement are committed atomically and immutable through the survey API. Duplicate submissions do not grant additional rewards.
- Supabase table public.customer_survey_2026: completed_at, answers, complimentary_passepartout_earned_at, complimentary_passepartout_redeemed_at. Inspect or export in the Supabase dashboard; do not export code hashes. Redemption is a future checkout/manual fulfillment task; do not mark redeemed on survey completion.
- Uses existing RESEND_API_KEY and service role credentials server-side; optional CUSTOMER_SURVEY_CODE_SECRET for key isolation. No client DB grants.
- Before outreach: review email consent/opt-outs and campaign recipient list. Public URL is not a public signup. BCC the eligible recipients in one email. No marketing send is authorized by this implementation.
- Pricing is hypothetical; expected price is captured before anchored questions. Existing Connect catalogue + clearly prospective suggestions; product photos from pilot assets.
- QA: verify actual images, mobile navigation, email arrival, invalid/expired codes, duplicate submission, unknown email, RLS grants, reward status and exact database record. Do not send until verified.
