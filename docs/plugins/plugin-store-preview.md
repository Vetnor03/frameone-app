# RE:MIND Plugin Store — independent engineering preview

Product naming: **Plugins** in the future module picker; **Plugin Store** in
the dedicated tab. The user-facing store is a RE:MIND product with a
provider-neutral registry. Keep upstream project names, authors and license
information in source credits and engineering integration identifiers where
appropriate. Do not imply affiliation with any provider, erase attribution,
or label community-origin work as authored by RE:MIND.

This change implements only a gated review page at `/dev/plugins`. It uses
the independently generated, local PNG samples from the native-size BYOS
research, without calling any provider API, executing third-party templates
in the app, loading remote images, installing anything or contacting a frame.
No new device module is exposed. No production flag, firmware, OTA 2.7.6,
database or user configuration changes. The existing provider-specific
engineering page remains separate; it must not serve as the public store.

On a protected review deployment only, set `PLUGIN_STORE_TEST_ENABLED=true`
and `PLUGIN_STORE_TEST_USER_ID` to one authenticated test user. Both are
required; all others see the not-found page (Next.js may stream it with HTTP 200). Do not set them on a pilot deployment.

The fixtures are **test samples**, not installable registry entries, and only
use fictional data. School Timetable has four exact-size test previews;
Elegant Countdown has two (the full-screen and wide-half variants were
flagged for review by the render lab and are intentionally not offered).
Missing sizes never fall back to an unrelated aspect ratio. Only the 4 core
cell geometries and light-theme samples were tested; the remaining 4×4 grid
spans, dark mode, production sandbox, compatibility with long data, and
physical frames still need verification. App thumbnails may visually scale
to fit the card, but they preserve their aspect ratio; the device transport
must remain pixel-exact.

The preview uses locally generated PNGs, not publisher screenshots.
See [upstream notices](preview-notices.md). Before actual publication, a
separate versioned registry must verify the rights, capture source revisions,
review data and asset dependencies and validate each requested geometry and
theme. Installation must additionally be backed by an isolated renderer,
tenant-scoped settings, a cache and actual RMI1 hardware testing. Do not
treat discovery or a lab screenshot as approval for public installation.
