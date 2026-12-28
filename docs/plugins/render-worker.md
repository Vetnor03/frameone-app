# RE:MIND Plugin Store — offline render worker

## Scope and boundaries

Provider-neutral worker and source preparation for the independent Plugin
Store. The first supported execution profile is **static recipes, light
theme and four native cell geometries**. The existing RMI1 encoder is reused
without scaling or a provider-specific firmware module.

The worker is not an app route, a deployed service, or an installation API.
It has no production credentials, database, external data delivery, device
access, OTA mechanism or registry publication permissions. A laboratory pass
is a test result; every response explicitly remains non-publishable.
The app's existing pilot/production behavior and OTA 2.7.6 are unmodified.

## Pipeline

1. Use the independent offline catalog filter (PR #1694); a declaration is
   only a discovery candidate. Obtain candidate checkouts separately in a
   controlled importer (no repository-provided scripts or arbitrary archive
   URLs). No auto-fetch implementation is included here.
2. Run `node tools/inspect-checkouts.mjs candidates.json trusted-checkouts.json`
   inside `workers/plugin-renderer`. The second input is an operator-owned
   map of candidate key to local checkout path. The inspector verifies the
   expected canonical origin, pins a commit, checks the canonical MIT
   permission text and exact license digest, and finds one unambiguous recipe
   directory. It never executes code, never grants rights or promotes a
   plugin; non-MIT sources and ambiguous/missing data remain pending.
   A matching MIT text is NOT proof of third-party assets/data rights.
3. Review the source and applicable rights (including assets/data, dependency
   notices, and whether the source is appropriate for static lab testing).
   Prepare an operator-owned array of reviewed inputs with the inspector's
   fields, trusted local `checkout`, `rightsReviewed: true` for that exact
   **lab** revision, and explicit synthetic `fixtureSettings`,
   `fixtureData`, optional `testingDate` and `expectedText`. A digest check
   and pinned Git blob reads reject stale/unreviewed sources.
4. Run `node tools/plan-batch.mjs candidates.json reviewed-local-sources.json`.
   Inputs are local JSON arrays. The output is a private JSON object with
   `jobs` and `results`; no worker, network or publication is triggered.
   The plan uses each original named layout file, shared markup and static
   field defaults, only if present and within limits. No fallback to a
   full-screen image or handwritten plugin-specific layout.
5. Execute each job in a **separate, isolated worker instance** using
   `node run-job.mjs`, sending one job JSON to stdin and capturing its JSON
   result from stdout. A successful lab render returns base64 PNG and RMI1
   assets; `review` is not a pass; `blocked` returns a bounded reason code.
   The output can be staged for validation but never automatically published.

The `run-job.mjs` entrypoint requires the trusted operator environment
variables `PLUGIN_FRAMEWORK_DIR` (pinned framework public directory) and
`CHROMIUM_EXECUTABLE` (a compatible, sandboxed Chromium installation).
The exact framework CSS/font digests are pinned in `framework-assets.json`;
no framework or font binaries are copied into the repository. The upstream
framework commit and its separate font/third-party license notices retain
their original attribution:
https://github.com/usetrmnl/trmnl-framework/tree/db8c6e4e2cf3c20060fe6a488819b78bc8861a10

## Worker isolation (deployment is an explicit prerequisite)

A sandboxed operating-system/container runtime is REQUIRED before submitting
untrusted recipes. The production entrypoint does not accept launch flags from
the job, and never disables the Chromium sandbox. A safe deployment must:

- run a dedicated unprivileged process/container per job, with no secrets,
  no production mounts or database keys, no network, no host sockets;
- mount only the verified framework read-only; hard-cap CPU, RSS, PIDs,
  tmp storage and wall time, and kill the whole sandbox on timeout;
- verify Chromium's sandbox works under the target runtime; fail closed,
  never use privileged containers or `--no-sandbox` as a deployment fix;
- run dependency vulnerability/license review and reproducible deployment
  smoke tests before processing other people's templates;
- keep source acquisition, rights review, live data broker, renderer and
  user-scoped cache separately authorized.

Defense in depth: bounded JSON, data/HTML sizes, native geometry checks,
static-only strategy, Liquid strict filters and deny-all template FS,
active-content prechecks before and after interpolation, disabled JavaScript,
CSP, fresh Chromium context, intercept/fulfill allowed requests from local
buffers only, no real HTTP listener. Browser-level controls are NOT a
substitute for OS-level isolation and the heuristic is NOT an HTML sanitizer.
No direct URLs, OAuth, polling, transforms or serverless code in this worker.
Only the pinned local CSS/fonts and bounded inline image data are allowed.

Worker dependencies are independent from Next.js. Install and run unit tests:

```sh
cd workers/plugin-renderer
npm ci
npm test
```

The standalone quality workflow runs the offline tests on renderer changes;
it does not deploy anything or process external recipes.

## Lab results, 24 Dec 2026

Catalog snapshot fc60296db9568b4cd7f49398c82dd4891f3e7ab2: 369 entries,
145 candidates from the first-stage strict metadata policy. The batch planner
processed all 145 **metadata records**, with 142 pending source/rights review,
three locally acquired/pinned MIT sources, and eight actual render jobs.
This is not an automatic compatibility claim about 145 plugins.

| Recipe | Full 800x480 | Wide 792x232 | Tall 392x472 | Quarter 392x232 |
|---|---|---|---|---|
| School Timetable | Lab pass | Lab pass | Lab pass | Lab pass |
| Elegant Countdown Countup Display | Review | Review | Lab pass | Lab pass |
| Rolling Month Calendar | Blocked | Blocked | Blocked | Blocked |

School: https://github.com/abaidan/trmnl-school-timetable/tree/792ff1384aa40d134a23aa1e6d108dfec7179250
(MIT, Alex Baidan); invented class 7B and lesson entries.
Countdown: https://github.com/alisterscott/trmnl-countdown-countup/tree/b35d388d74da7f0ffb075b53fb59f829ce6de5b7
(MIT, Alister Scott); author's 2026-06-09 fixture date and target 2026-06-10.
The split-flap large numeral triggered the conservative text-clip diagnostic
in full and wide formats. Rolling Calendar: https://github.com/BartSchuurmans/trmnl-rolling-month-calendar/tree/023c44e61fc6ceef0c8fe77a379a03a6542f67fe
(MIT, Bart Schuurmans); blocked for polling strategy before executing markup.

The worker produced eight PNGs/RMI1 packets that match the original local
prototype outputs byte-for-byte. Six variants passed and two need review.
A synthetic external-image URL was blocked by the local resource policy.
12 offline unit tests passed. The pinned source inspector matched all three
local MIT licenses/commits but did not grant rights approval.
Lab render times approximately 3.9–5.4 s per variant, not a capacity estimate.

The lab used local reviewed fixture inputs and synthetic data with a disposable
Chromium binary that required disabling the OS browser sandbox in the test
harness. The committed entrypoint does NOT do that. The environment cannot
validate the target sandbox, so no unreviewed recipe was rendered and no
production worker was deployed. A browser-only trial is not security approval.

## Next stage

Acquire/inspect remaining sources in a controlled importer, verify rights,
and run the worker under the target network-denied sandbox. Add theme,
geometry and representative/extreme data test matrices; more strategies and
third-party data require a separately reviewed broker. Only approved pinned
revisions and sizes should enter the store registry. Then build per-cell
configuration/cache/assignment and test the physical frame. Firmware only
needs the universal image transport, not an OTA for each future plugin.
