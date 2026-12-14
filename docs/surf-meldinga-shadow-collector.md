# Meldinga reference calibration — Bore shadow collector

This is a staging/validation implementation for #1654. It does not change production surf scoring, personal experiences, firmware, spot coordinates, or surf UI.

- Start with Bore, match exact native UTC forecast time; do not treat the coordinate difference as a blocker.
- Store the full public Meldinga snapshot and one contemporary RE:MIND native comparison per 15-minute collection slot. Missing reference or stale native data is not a match. Never backfill historical RE:MIND forecasts from today's current score.
- The native score is requested without user context. Only allowlisted numerical inputs and ratings are stored; the entire native response is not retained.
- Separate size (0, 0.5, 1, 2, 3) and conditions (red/orange/green); do not invent a reference rating 1–6. Evaluate ordinal agreement and size/condition relationships separately.
- Reference collection continues even if the native score fails. This is an external forecast reference, not an observed surf session.
- The reference source recommends 900 seconds; no client or frame polling. Begin with Bore; use the actual spot catalogue schema before expanding.

## Deployment gates

1. Review and run parser and application CI; verify the reference API from the deployment environment.
2. Generate a normal Supabase migration from the SQL below using the project's migration tooling, apply to staging, test grants/RLS and idempotent writes. The SQL below is a proposal, not an applied migration.
3. Configure the existing authenticated cron infrastructure to call `/api/cron/meldinga-shadow` at `*/15 * * * *` only if the hosting plan supports it. Route additionally requires `MELDINGA_SHADOW_ENABLED=1` and the existing `CRON_SECRET` bearer. Do not enable until the migration is applied.
4. Verify one real stored snapshot and matched current-hour comparison; review errors and rate limits, then enable scheduled collection. Add coverage diagnostics and held-out analysis before proposing any model change.

## Proposed database schema (not applied)

```sql
create table public.surf_reference_snapshots (
  spot_id text not null,
  poll_slot timestamptz not null,
  fetched_at timestamptz not null,
  forecast_date date not null,
  generated_at timestamptz not null,
  reference_payload jsonb not null,
  comparison_status text not null check (comparison_status in ('matched','reference_unrated','native_unavailable','native_not_comparable')),
  comparison jsonb,
  model_version text not null,
  primary key (spot_id, poll_slot)
);
alter table public.surf_reference_snapshots enable row level security;
revoke all on public.surf_reference_snapshots from public, anon, authenticated;
grant select, insert on public.surf_reference_snapshots to service_role;
create index surf_reference_snapshots_forecast_date_idx on public.surf_reference_snapshots (spot_id, forecast_date);
```

No public read or write policy. Retain source timestamps, attribution and raw reference payload, including tide datum; do not treat mean period as peak period or the Meldinga energy index as physical wave power. Before expanding beyond Bore, review retention/storage and deduplication of unchanged forecast packages.

Attribution: [Meldinga and underlying source information](https://meldinga.no/datagrunnlag).


## Per-frame Connect (owner direction, 2026-12-14)

Connect is opt-in and frame-scoped. Production schema inspection found both user/provider and device/provider uniqueness in `user_integrations`; reusing it could prevent the same owner connecting a second frame. Use an independent table, one row per frame, with no client access. Both app users and device tokens must be resolved to the exact frame before applying a correction. Only owners/admins can connect or disconnect; other frame members can read status. No provider credentials are required.

```sql
create table public.surf_meldinga_connections (
  device_id text primary key references public.devices(device_id) on delete cascade,
  connected_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.surf_meldinga_connections enable row level security;
revoke all on public.surf_meldinga_connections from public, anon, authenticated;
grant select, insert, update, delete on public.surf_meldinga_connections to service_role;
```

SQL proposal only: generate/review migration using project tooling, verify in staging before enabling. No production schema changes were made. Staging project was reported inactive during inspection, and Supabase CLI was unavailable in the execution container.

- `MELDINGA_CONNECT_ENABLED=1` exposes the experimental Connect button after successful authorized status lookup. It should remain off until backend wiring and end-to-end checks are done.
- `MELDINGA_ENHANCEMENT_ENABLED=1` separately permits scoring influence. Both switches and the connection row must be present. Disconnect deletes the row; no connection lookup caching. A missing row, missing auth, unauthorized frame, DB error or either disabled switch yields the original scorer.
- The draft policy still needs to be wired into all actual scoring paths and connection-specific cache/refresh invalidation. Do not enable the app button or either enhancement flag until these gates and an actual validated reference mapping/transfer artifact are available. Real-world corrections have not been established.
- API/UI tests must prove two frames of the same owner stay independent, a nonmember cannot read/write, a regular member cannot change settings, switching frames never displays or modifies the wrong connection, and no correction survives disconnection. Source-level tests are not a substitute for these database-backed checks.
