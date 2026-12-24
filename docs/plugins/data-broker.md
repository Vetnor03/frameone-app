# Independent Plugin Store — generic data broker lab

## Why separate retrieval from rendering?

The source inventory (#1698) found 102 candidates needing a data broker.
95 are polling candidates, of which 39 have neither declared transforms
nor declared authorization. Those 39 are a priority for review, **not**
39 guaranteed supported or installable plugins. The remaining polling
candidates may need explicit auth, multiple host policies, normalization,
or reviewed declarative transforms; webhook, unknown-strategy and
serverless candidates are not supported by this profile.

The renderer stays network-denied. Only normalized JSON travels from
the data broker to the existing exact-size render worker.

## Implemented lab-only profile

- Operator-defined versioned manifests pin a recipe revision, approved
  HTTPS host/path, typed parameters, fixed queries, up to three sources,
  projection of named JSON fields, and refresh/stale TTL. The generic
  projection handles structured objects, arrays, nullable scalars and
  bounded values. The public API caller never compiles arbitrary catalog
  URLs, raw Liquid URLs, JavaScript, custom serverless code or credentials.
- GET-only public IPv4 HTTPS, DNS checked and pinned to the TLS connection,
  valid certificate for the host, redirects denied; private and reserved
  addresses rejected. In production independently enforce egress
  allowlisting. IPv6-only providers, credentials/OAuth, dynamic headers,
  POST, transformations and non-JSON media remain unsupported.
- Eight-second timeout per request including DNS, maximum 512 KiB
  response, 48 KiB normalized output, 2,500 total projected nodes,
  bounded strings and arrays, sequential atomic multi-source refresh.
- Cache keyed by tenant, instance, recipe, source+policy revision and
  normalized params; identical concurrent requests are deduplicated.
  Eight simultaneous refreshes and 192 cache entries per process.
  Transient failure backs off for 60 seconds and can return bounded stale
  data with the original timestamp. A policy or schema failure purges the
  entry. Partial multi-source responses are never cached or returned.
- Trusted lab host adapter `prepareBrokeredRecipe(spec, brokerResult)`
  requires independently rights-reviewed pinned source, explicit GET
  polling, no source-auth headers/body or serverless declaration, matching
  recipe/source/policy IDs, fresh/cached unexpired data and no overriding
  settings. Renderer execution remains static with an inert JSON payload.
  The original static-only API does not accept polling sources. Stale
  results must not trigger a new render that would imply freshness.

This is an internal lab module, not an API endpoint or production service.
The host must authenticate/authorize tenant+instance and bind the result
to that same request. Cache is process-memory only, cleared on restart.
Before rollout, add a persistent user-scoped cache and scheduler,
provider-wide quotas/rate limiting across instances, observable retries,
approved egress, rights/license/attribution checks, secret-isolated
credential broker when needed and a reviewed publication gate.
Each distinct data contract needs validation; one common motor avoids
hand-written executors, not all provider-specific review.

## Real public-data smoke test — 24 December 2026

Lab policy `lab/noaa.mjs` uses one pinned MIT candidate's data contract,
Upcoming Tides (NOAA), limited to the two sources referenced by its
layout's IDX_0 and IDX_1 namespaces. A third configured polling source was
not referenced in the pinned layout files, so this lab does not call it.
The public example station is San Francisco, station 9414290; not a user's
location. No upstream plugin templates are copied or executed.

NOAA documents the public [Data Retrieval API](https://api.tidesandcurrents.noaa.gov/api/prod/)
and [Metadata API](https://api.tidesandcurrents.noaa.gov/mdapi/dev/).
This test checks transport and normalized data only, not broad data
redistribution permission or native layout compatibility.

Actual ephemeral Vercel Sandbox (fra1, 1 vCPU, 2 GB, no public ports,
egress allowlist only api.tidesandcurrents.noaa.gov):

| Observation | Result |
| --- | --- |
| Public HTTPS GETs on first request | 2 |
| First broker result | fresh |
| Normalized tide predictions | 31 |
| Station records | 1 |
| Immediate next request | cached, same projected JSON |
| Additional provider requests on cache hit | 0 |
| Request to non-approved domain | DNS resolution denied |
| Broker automated tests in sandbox | 11/11 passed |
| Session | stopped after ~29 seconds |

The broker-to-render adapter is separately tested locally with synthetic
data and a local Git fixture. NOAA's existing layout uses named Liquid
render calls; the current worker's filesystem/template access guard blocks
those. No NOAA bitmap or new production plugin was generated. A safe
in-memory named-partial compatibility review is a later milestone, never
a permission to access host files.

To rerun locally, `cd workers/plugin-data-broker && npm test`.
For a network smoke test, run `node lab/run-noaa.mjs` only in a
short-lived controlled VM with the approved single-host egress policy.
No dependencies, credentials, app/OTA or production database are needed.
