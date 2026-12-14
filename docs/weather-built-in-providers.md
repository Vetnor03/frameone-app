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
