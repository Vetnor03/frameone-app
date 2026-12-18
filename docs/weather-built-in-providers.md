# Built-in weather providers — phase 1
Yr and Storm are not user-connectable services. MET Norway Locationforecast is
sampled automatically for active Weather profiles by the existing authenticated
server prefetch job. The primary Open-Meteo response, frame payload, layout and
wake schedules are unchanged. Provider errors cannot fail the primary response.
MET snapshots and paired temperature/wind samples are kept in separate
service-role-only cache rows (latest comparison per location, not a historical
accuracy dataset). Requests are rounded, cached to the HTTP Expires header,
conditionally revalidated with Last-Modified, and identified by the RE:MIND
website. See https://api.met.no/doc/TermsOfService.
No MET-derived data is displayed at this stage.
Before enabling blended output: add durable time-of-issue/target-time history,
observation matching (Frost and other appropriate stations), parameter/horizon/
region-specific out-of-sample validation, overlapping-model safeguards, and
visible attribution (MET Norway CC BY 4.0; derived product). Handle precipitation
interval alignment separately. Keep the existing forecast as fallback. Storm
remains pending licensed API access and is not fetched or displayed.

## Phase 2: bounded forecast verification (shadow only)
The existing service-role-only shadow row now keeps up to 120 six-hour
snapshots for 30 days, with capture time and source freshness, paired future
targets through 48 hours, and matched Frost observations. The primary cache
and device output are unchanged. No new database permissions or migration.
Set server-only `FROST_CLIENT_ID` (register at https://frost.met.no/auth/requestCredentials.html)
and `FROST_STATIONS_JSON` (JSON mapping rounded "lat,lon" to verified primary
station ID "SN…:0", or an object with `station` and `elements` for
parameter-specific approval; for example `{"station":"SN44640:0","elements":["air_temperature"]}`).
Verify station distance, elevation, wind exposure and measurement availability
before mapping. Stavanger–Våland is a nearby temperature-only pilot reference
for the Stavanger city profile; its elevation differs from the forecast point,
and wind is deliberately not verified against this station. No provider
weighting may be activated from this pilot without representativeness review. Unknown locations intentionally do
not get observation scores. Frost v0 requests select hourly instant
temperature/wind, default levels, quality 0/1, and reject ambiguous data.
Metrics are MAE per parameter and 0–6, 6–24, 24–48 hour horizon; at most one
forecast per target per horizon, with chronological 30% holdout and minimum
72 observations spanning 7 days. A candidate requires >10% improvement on
both training and holdout. This is diagnostic, not production weighting.
No weather output is modified. Precipitation, more diverse models, automated
representative station selection, external validation and attribution remain
future work. For scale, move history to a dedicated table with explicit retention.


The cache also records station configuration, attempted/successful observation
fetch times, and a status (not configured, missing credentials, ok, empty or
unavailable). An unavailable station cannot erase prior good observations.
Initial fetches backfill up to seven days; routine requests cover 72 hours.
