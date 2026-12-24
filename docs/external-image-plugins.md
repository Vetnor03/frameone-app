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
