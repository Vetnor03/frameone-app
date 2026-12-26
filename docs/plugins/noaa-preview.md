# NOAA native preview · 26 December 2026

This is a diagnostic preview, not a publishable recipe. The original full
layout failed closed with external_resource on the title image. The default
renderer and publication policy remain unchanged.

Using the pinned five blobs and the separate NOAA broker projection described
in local-templates.md, build one static lab job per SHAPES entry. Use English
units, 24-hour time, tide levels enabled and instance name Tides · UTC. Require
San Francisco, 9414290, rising and four checked event times in visible text.
Call prepareTitlePreview(raw) from tools/title-preview.mjs only in the offline
lab. Keep evidence beside the result. The derived job omits one simple static
HTTPS title icon. No provider asset was downloaded. The helper is a narrow
diagnostic transformation, not a sanitizer or a rights decision.

The builder verified 24 pinned framework assets before snapshotting under
deny-all. Each job ran in a separate deny-all Vercel VM with the locked
Chromium runtime. Checked negative egress, validated transfer SHA-256 and used
validateWorkerResult to check geometry, packet length and CRC and reconstruct
the preview from RMI1 on the host. Temporary guests stopped and snapshot removed.
See noaa-preview-2026-12-26.json for exact packet and template digests.

All four previews matched visible text with zero clipped nodes. Visual review
found intact tide icons and times. The horizontal half uses small labels,
and the vertical view displays seven events compared with eight on the full
view. Test legibility on hardware. UTC only. Source asset review, timezone
behavior and original-template compatibility remain open. Do not count these
modified lab passes as a production compatibility result.
