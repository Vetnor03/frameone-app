# External image plugins — engineering phase 1 (unreleased)

## Product direction

One user-facing **TRMNL** module in RE:MIND's existing cell picker, including
full-screen 4×4. When placed, a dedicated tab shows a searchable catalog of
native TRMNL plugins and community Recipes (with categories, title, description,
author and genuine publisher screen previews where the API/licensing permits).
The user selects/configures a plugin per cell; multiple cells and Dynamic Layout
must remain independently configurable. No individual plugin renderer, manual
per-plugin visual tuning, or firmware download on plugin installation.

Do not copy the TRMNL firmware/UI. RE:MIND owns pairing, layout, theme, power,
network/MQTT, update scheduling, and the pixel transport. TRMNL (or another
provider) owns its plugin data and rendering.

## Implemented in phase 1

- Versioned provider-neutral 1-bit raster transport RMI1. A set bit is ink, not
  an absolute black pixel. The frame validates the requested geometry and theme
  before drawing at native resolution. No HTML, JS, native code or decoder
  specific to a plugin is executed on the device.
- Full panel 800×480; split cells reserve a 4 px gutter on each edge so bitmap
  content cannot erase a divider. The backend receives the actual content width
  and height (not just a nominal grid size). All 16 shapes are represented.
- Strict binary length and CRC check; reject wrong size, theme, magic, length,
  reserved bytes, CRC or invalid geometry.
- One authenticated, same-origin, bounded download before drawing on the
  engineering target. No network read during paged drawing. PSRAM-only buffer,
  at most 48,256 bytes total allocated for valid nonoverlapping cells + headers.
  Multiple visible cells cache independently for the current render transaction.
- Synthetic chart fixture with independent reflow for narrow/wide cells, not
  resampled screenshots. Test endpoint is off unless one explicit engineering
  device ID is configured; device bearer token is additionally required.
- Native C++/Node tests cover 100 legal grid placements × 2 themes, actual
  module preload/draw/cache, rejection and allocation failure.

### RMI1 wire format

All integers little-endian.

| Offset | Size | Value |
|---|---:|---|
| 0 | 4 | ASCII RMI1 |
| 4 | 2 | Width in pixels |
| 6 | 2 | Height in pixels |
| 8 | 1 | 0 = light, 1 = dark |
| 9 | 3 | Zero / reserved |
| 12 | 4 | CRC-32 of packed ink plane (IEEE) |
| 16 | ceil(width / 8) × height | Row-major MSB-first, unused row-end bits zero |

Example: 800×480 requires 48,016 total bytes. A split 2×2 cell's actual
content is 392×232 and requires 11,384 total bytes. Backend must render this
size, not stretch a different aspect ratio.

## Test isolation

Normal firmware uses `FRAME_EXTERNAL_IMAGE_EXPERIMENTAL=0`. The dedicated
`alfred_v1_2_external_image_test` PlatformIO build is engineering-only; do not
publish its binary to OTA. Test endpoint `GET /api/device/external-image` stays
404 unless `EXTERNAL_IMAGE_TEST_DEVICE_ID` equals the caller's device ID and
the authenticated bearer token matches. No database migration, settings mutation,
production deploy, user-facing module picker change, or real TRMNL call is part of
this PR.

An authorized future engineering test must enable the fixture on a review/test
backend, point an experimental firmware at that trusted backend, and assign a
`trmnl` cell ONLY on an engineering device. Test mixed and full-screen layouts,
light/dark, redraws, failed requests, successful retry, clipping, battery overlay,
peak heap and physical readability. Current fixture is static; real content
revision/hash, stale-but-valid fallback and update scheduling are not yet wired.
Do not allow the experimental firmware or endpoint on the pilot fleet.

## Phase 2 gates (before real catalog/production)

1. Confirm with TRMNL supported production-size per-plugin images, render
   dimensions/device model, theme, refresh bounds, rate limits, and commercial
   partner/BYOD license. The documented plugin screenshot operation yields
   reduced-resolution previews for app UI, not panel images. Official Device API
   returns a rendered screen; verify whether a supported full-resolution
   single-plugin/cell image can be delivered without playlist side effects.
   Do not poll preview endpoints as a production render service or bypass licensing.
2. Implement backend provider adapter and OAuth with scoped credentials stored
   server-side only. Catalog fetches published native/third-party plugins and
   Recipes, uses authorized publisher screenshots or preview assets (not merely
   logos), and shows template examples before personal data is configured where
   available. Incompatibility should be shown explicitly, not hidden or stretched.
3. Use the provider render format with the exact cell size when supported.
   For a preset provider format, support only geometries where aspect ratio,
   pixel size and quality match (or intentional unscaled padding); otherwise
   disable that combination. Do not manually build or individually tune plugins.
   Any future self-rendered recipes must use explicitly licensed, supported
   markup and automated sandboxed layout; not the default strategy.
4. Store per-layout/per-cell instance assignment and provider render cache keyed
   by user/device, instance, revision, size and theme. Never cross users' image
   or authorization caches. Wire existing content-revision/render-state hash
   and MQTT notification so active-mode changes refresh promptly, while sleeping
   battery-powered frames honor normal power and wake scheduling. Keep the last
   valid same-instance/size/theme image on temporary outage; never publish a
   successful revision for a failed render.
5. Build RE:MIND-native catalog/detail/settings UI and app preview; integrate
   provider OAuth and licensing, then run integration, physical and memory QA.
   One normal OTA once the universal module is approved; later plugins are
   downloaded as content, not executable firmware.

Reference: official [TRMNL API](https://trmnl.com/api-docs), [Display API](https://docs.trmnl.com/go/private-api/screens),
[Framework View](https://trmnl.com/framework/docs/3.4/view),
[Developer Apps](https://help.trmnl.com/en/articles/17225165-developer-apps).

## Phase 2a — read-only catalog (unreleased)

The official TRMNL catalog adapter and reusable TRMNL tab are available for
engineering review. The app does **not** create or install a plugin, assign it
to a cell, or use its preview as a device render.

- Official endpoints: [TRMNL API](https://trmnl.com/api-docs) — GET
  /api/plugins, /api/recipes, /api/categories. Search and category selection
  use the upstream search contract; the latter uses #category for Recipes.
  The two result streams paginate independently.
- Cards display the published Recipe's documented screenshot_url, when
  available and on an approved TRMNL asset host. Native plugin image_url
  is an icon, explicitly not a screen preview. Images are contained at their
  own aspect ratio, not stretched; missing/expired/unknown-host images show
  an honest fallback. The publisher must be entitled to share the example.
  Displaying publisher previews commercially still requires confirmation.
- Upstream data is normalized into an allowlisted DTO. No configuration,
  OAuth data, raw response, or key reaches the client. No arbitrary remote
  image proxy. Requests are read-only, timed out, size-bounded, non-cached,
  and never follow redirects with the API key.
- Both /dev/trmnl and /api/integrations/trmnl/catalog independently verify the
  authenticated Supabase user's ID against TRMNL_CATALOG_TEST_USER_ID. If
  not configured, they return 404. No picker/tab-bar/firmware/OTA changes,
  DB migration, or configuration write. The tab is intentionally not linked
  from production navigation.

### Engineering review setup

On an isolated, access-protected review deployment, configure the UUID of a
dedicated RE:MIND test user in TRMNL_CATALOG_TEST_USER_ID and a dedicated
TRMNL test account's scoped **read-only** API key in
TRMNL_CATALOG_TEST_TOKEN. Use a clean test account without private authored
third-party plugins: /api/plugins may contain those, and published_at is not
a publication-status flag. Before public rollout confirm a published-only
catalog contract or per-user catalog semantics. Store the key server-side (never NEXT_PUBLIC_, chat, or
git). Sign in as the allowlisted RE:MIND user and open /dev/trmnl. Check both
catalog types, categories, search, cursor pagination, missing images and
publisher screenshot proportions. Sign in as a different test user and
confirm the page and API return 404. Remove both env vars after review.

This temporary single-user credential is not the production connection model.
Before enabling for customers, register the RE:MIND OAuth app with TRMNL,
use per-user scoped credentials encrypted server-side, implement consent and
provider installation/configuration, verify native-size renders and partner
terms, and complete the phase 2 gates above. The supported recipe install
operation is POST /api/recipes/{id}/installs; it can mirror the publisher
or fork with custom fields. Do not assume one universal install action.

## Phase 2b — isolated install and configured preview test (unreleased)

After catalog review, an independent, off-by-default content gate allows the
same allowlisted RE:MIND tester to exercise official TRMNL installation and
preview operations. On a protected branch-specific review deployment only,
set TRMNL_CONTENT_TEST_ENABLED=true, TRMNL_CONTENT_TEST_ACCOUNT_ID to the
dedicated clean TRMNL account's numeric user ID (GET /api/me), and
TRMNL_CONTENT_TEST_TOKEN to a server-side key scoped to read + content +
profile. TRMNL requires profile for GET /api/me, which we use only to verify
the account ID; no profile mutation is issued. Use the same clean account
for the read-only catalog. Do not grant devices, delete, or apps capabilities.
See [TRMNL Account API Keys](https://help.trmnl.com/en/articles/11195228-account-api-keys):
a confirmed email and a registered Developer-edition device are prerequisites
for scoped account API keys; BYOD includes Developer access. Do not purchase
a license solely to test this until partner/test access has been discussed. No API key is to be pasted in chat/git
or exposed as NEXT_PUBLIC_. The API independently validates the authenticated
RE:MIND user, the flag, the exact TRMNL account identity on every operation,
and a same-origin JSON request. Vercel production is explicitly denied even
if the content variables are accidentally configured there. The raw /me response may contain secrets;
it is never exposed or logged.

- Catalog detail fetches the source from TRMNL and displays explicit provider
  choices. The current OpenAPI describes install_choices as generic objects:
  the adapter only accepts recognizable labelled IDs, and **live field shape
  must be verified** with a test account before considering this flow proven.
  If no safe option is known, no installation is offered.
- Prepare uses the current source revision and official
  POST /api/plugin_installations with a UUID Idempotency-Key. Retry uses the
  same key (session storage). Completion is separate and only allowed when
  the provider's state and typed configuration readiness both say ready.
  The first test allows self-contained official sources and simple community
  recipes only, no third-party OAuth connection or inherited author OAuth.
  A pending setup that needs fields lists blocking labels, but no configuration
  values/secrets/URLs are exposed and no config inputs are enabled yet.
  Add generic typed configuration support after inspecting the real contract;
  don't implement individual plugin-specific forms.
- No device_id is sent. Existing installations with a device attached cannot
  be completed or cancelled. Cancel is only for pending setup, not completed
  content; if provider scope refuses cancel, allow the pending setup to expire.
- The private lab lists configured test instances (including ones created
  manually in the TRMNL dashboard) and generates a reduced-resolution app PNG
  via POST /api/plugin_settings/{id}/screenshots. The four documented markup
  presets are full, horizontal half, vertical half, quadrant; the result
  is polled with a bounded active window, checked for a PNG header and
  displayed without aspect distortion. No preview is passed to RMI1 or OTA.
  The preview's pixel dimensions are displayed as received.
- The catalog gate remains independent, and normal app tab/picker, user
  devices, playlists, database, firmware, MQTT and OTA are unchanged.

### Smoke test with real credentials (pending)

1. Sign into the protected preview as the allowlisted RE:MIND user, visit
   /dev/trmnl. Verify both streams and screenshots. As a different user,
   both catalog and engineering endpoints/page must return 404.
2. Choose an independent, no-login TRMNL plugin or published simple recipe.
   Examine the available installation choices (if returned). Prepare, then
   check status and complete only when the provider declares readiness;
   repeat the same prepare key or retry a timed-out request without creating
   a duplicate. Check the instance shows in My test plugins/TRMNL dashboard.
   On setup_required, do not attempt completion; cancel pending setup or let
   it expire. Do not test with another user's data or an attached device.
3. Test an already configured test instance across all four preview shapes,
   note returned resolution, error/expiry/rate-limit behavior, and verify
   nothing appeared on any physical frame or playlist. A visual preview is
   **not** evidence of native panel resolution.
4. Remove the content test variables after testing. A separate provider
   partnership/native-resolution contract and per-user OAuth remain mandatory
   before pilot rollout. No paid BYOD/device purchase should be made solely
   for this test until TRMNL requirements are confirmed.
