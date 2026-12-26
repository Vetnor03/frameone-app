# Job-local Liquid templates

Offline renderer experiment on top of #1700. The inventory previously grouped
76 slots under template_file_access. These are not 76 verified fixes.

The supported form is a named template block and render with a quoted
identifier plus named arguments. Declarations are registered at parse time
per document. A child gets explicit arguments and a fresh Liquid scope.
The renderer uses the tag parser and child-context behavior of the locked
LiquidJS 10.24.0. Re-run the isolation tests when upgrading. The policy scan
alone is not a parser or proof of renderability. Dynamic paths, filesystem
partials, layout and include remain unsupported. Limits are 32 definitions,
8 active calls, 256 calls total and no recursive references during execution.
Maintain the separate no-egress VM, process limits and post-render checks.

## NOAA experiment, 26 December 2026

* Acquisition VM restricted to github.com. Read the five original Liquid
  blobs from src at jbarreiros/trmnl_noaa_tides revision
  d3f2a3ee69ceda7743ac2a6e039512aee57e5c75 without checkout.
  LICENSE SHA-256 matched the source inventory. No third-party files committed.
* Separate NOAA-only VM using the existing lab broker and public station
  9414290. Two HTTPS requests, 31 predictions and one station. Immediate repeat
  returned cached, with identical data. Projected JSON transfer SHA-256
  0b9a34b8c446ea7fa843222a1e82998c1a8b9f280d20c6f0cf13ebeb39ea4722.
* Separate deny-all Node 22 VM, TZ=UTC. For each SHAPES entry, pass shared
  and variant markup, broker projection as data, instanceName Tides, units
  english, time_format 24-hour and show_tide_levels yes through validateJob
  and renderDocument. Compare the text to the station name and ID, direction
  from the last preceding high/low, and four consecutive UTC times starting
  at that event. All four variants matched. Inline SVG counts in full,
  horizontal, vertical and quadrant were 8, 8, 7 and 4 respectively.
* All three temporary sessions stopped. No provider credentials, user input,
  publication, production calls or firmware changes.

This checks Liquid HTML, not Chromium layout, RMI1 or hardware. The source
references a remote logo. It was not fetched. Keep external requests blocked.
Asset rights, time zone handling, physical fit and data-use review remain
open. The direct lab input is not a production broker admission path.
