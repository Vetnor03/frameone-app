# TRMNL-compatible self-hosting — engineering evaluation (2026-12-24)

## Decision

Keep the experimental, provider-neutral RMI1 bitmap protocol and current cloud
catalog as separate paths. For an independent catalog, start with **open-source
recipe discovery + a RE:MIND-managed isolated rendering worker**, not a
direct public/multi-tenant deployment of a personal BYOS server. No production
deployment, pilot configuration, OTA manifest, firmware or live feature flag
changes are part of this work.

The official hosted BYOD offering and a self-hosted BYOS implementation are
different products. A self-hosted path avoids a hosted per-device license, but
compute, storage, third-party APIs and ongoing operations still cost money.
Open-source framework/server licensing does not confer rights to every recipe,
asset, screenshot, third-party service or trademark.

### Upstream evaluation

- [Terminus](https://github.com/usetrmnl/terminus), commit
  `988126739e666af9dc04a5d737cc651e250f931b`, MIT: useful upstream
  reference for rendering and import. Current remote importer transforms
  shared and full views only; do not assume it supports all mashup variants.
- [LaraPaper](https://github.com/usetrmnl/larapaper/tree/6eff5a86fb54602e4f98b6ba0ab6b17dc52ec96c), tested source 2026-12-24:
  imports full, half-horizontal, half-vertical, quadrant and shared recipe
  files, but can fall back to full-screen markup for missing smaller variants.
  Its documentation explicitly discourages public/multi-tenant deployment.
  Do not use fallback stretching or expose the application to our customers.
- [Independent recipe catalog](https://github.com/bnussbau/trmnl-recipe-catalog/tree/fc60296db9568b4cd7f49398c82dd4891f3e7ab2):
  snapshot has 369 entries, 329 declared compatible with LaraPaper. 169 have
  both that compatibility declaration and a license in the initial
  permissive-license allowlist; 135 of these have screenshot URLs. Our
  stricter offline policy also requires a canonical GitHub repository
  reference, usable name and key: 145 candidates, 113 with declared
  screenshots. These are **candidates**, not verified licenses or compatible
  RE:MIND installations. No images are downloaded or published by discovery.
  176 entries were excluded by license metadata, 24 by compatibility, 24
  by metadata validation (first applicable rejection).
- [TRMNL framework](https://github.com/usetrmnl/trmnl-framework/tree/db8c6e4e2cf3c20060fe6a488819b78bc8861a10):
  pinned framework 3.4.8 used in this experiment. Review separate font,
  image and library rights; respect each upstream notice. Do not assume all
  script libraries or earlier framework releases have the same license.

## Local proof of concept

Original MIT-licensed Liquid files (unmodified), pinned framework CSS,
LiquidJS 10.24.0 with strict filters, headless Chromium
(@sparticuz/chromium 158.0.1) and puppeteer-core 24.37.5.
Only reviewed fixture source and synthetic settings; JS and external network
requests disabled, CSP restricted, local fonts. The disposable lab uses a
Chromium distribution without the operating-system browser sandbox and is
**not** a production renderer. Production must enforce independent process
and network isolation, resource limits and a dedicated unprivileged identity.

Each screenshot was rendered at the actual pixel size calculated by
`geometryForSpans`, converted to a monochrome bitplane with no resizing,
then encoded by the existing `encodeInkPlane` function. Eight nonblank
native-size RMI1 packets were emitted (light theme). Inspected screenshots.

| Original recipe | Full 800x480 | Wide 792x232 | Tall 392x472 | Quarter 392x232 |
|---|---|---|---|---|
| [Elegant Countdown Countup Display, MIT](https://github.com/alisterscott/trmnl-countdown-countup/tree/b35d388d74da7f0ffb075b53fb59f829ce6de5b7) | Review | Review | Pass | Pass |
| [School Timetable, MIT](https://github.com/abaidan/trmnl-school-timetable/tree/792ff1384aa40d134a23aa1e6d108dfec7179250) | Pass | Pass | Pass | Pass |
| [Rolling Calendar, MIT](https://github.com/BartSchuurmans/trmnl-rolling-month-calendar/tree/023c44e61fc6ceef0c8fe77a379a03a6542f67fe) | Blocked | Blocked | Blocked | Blocked |
| RMI1 size including header (bytes) | 48016 | 22984 | 23144 | 11384 |

Countdown used the author's frozen test date 2026-06-09 and target 2026-06-10.
All variants rendered the expected one-day countdown; the generic DOM text
bounds heuristic flagged the large split-flap numeral in full and wide,
which need additional review before automatic publication. School Timetable
used invented class 7B and lesson entries; all variants produced expected
layout/data and passed the bounds check. The rolling calendar was rejected
by the lab's unsupported/unsafe-template-feature precheck. That does not
mean the recipe is malicious or can never be supported.

Measured browser rendering/conversion per successful variant roughly
0.95–1.22 seconds locally; not a production capacity or cost estimate.

Limits: no testing on physical frame, no dark mode, no long/extreme data or
arbitrary 4x4 grid spans, no polling/OAuth/JS/serverless integration, no
tested production sandbox, no catalog candidate promoted. LiquidJS is not
the complete TRMNL Liquid implementation and framework 3.4.8 may differ
from the recipe's requested version. The proof establishes a native-size
static-recipe path, not universal plugin support.

## Proposed next stage

1. Import offline candidate metadata (see `scripts/trmnl-byos/catalog-policy.mjs`),
   resolve upstream refs to immutable commits, verify per-recipe license,
   asset rights and third-party notices; retain authorship and original IDs.
   Treat catalog data as untrusted. No direct downloading of catalog archive
   URLs, screenshots, user-supplied hosts or arbitrary web content.
2. Build a separately deployed, unprivileged render worker with no secrets
   and no network by default. Reject unsupported tags/extensions, scripts,
   serverless code and external resources. Enforce render time/memory/image
   limits and isolate each job. Pin approved framework and Liquid engine
   releases. Data fetching, if later added, belongs in a separate,
   access-controlled broker with explicit allowed destinations and bounded
   response size; do not grant renderer access to production Supabase.
3. Validate each supported cell geometry, theme and representative data set
   (including overflow). Select the actual native recipe layout, never
   stretch a fallback. Generate our own preview PNGs and exact RMI1 packets;
   publish only compatible sizes and verified assets. If a layout does
   not pass, hide that choice rather than manually adapting every plugin.
4. A versioned RE:MIND registry serves only approved pinned revisions and our
   own previews; independent installation/configuration per cell; tenant
   isolated settings and cache, with last-known-good bitmap on failure.
   Keep import and approval separate. Revalidate updates and revoke bad
   revisions. No automatic updates of upstream templates straight to users.
5. Adapt the existing experimental module/tab to browse the approved
   registry (search/category/screenshots), not all discovery candidates.
   Unsupported shapes are disabled before selection. Use the existing
   provider-neutral RMI1 transport; no firmware install for individual
   plugins. A single initial firmware OTA is needed for devices that do
   not yet understand RMI1. Do not change the currently released 2.7.6 OTA.

Keep the cloud engineering path optional. Do not require a hosted TRMNL
license or account for this independent proof. Do not activate any
experimental feature for pilot users until an isolated worker, authorized
registry, application access controls and real-hardware tests are ready.
