# Public transit lab, 26 December 2026

The lab-only contracts in workers/plugin-data-broker/lab/transit.mjs use
pinned revisions, numeric stop identifiers and bounded response projections.
No registry publication or user data. Separate acquisition VMs for GitHub
and the two API origins. Verified source MIT digests and passed fresh
broker results to prepareBrokeredRecipe. One request per stop in the broker
test, followed by cache hits. The earlier Berlin discovery probe timed out.
No assets were downloaded. Live transport data and source files are not
stored in this report.

## Results

* Vienna stop 4111, first monitor and line, first four departures. Used
  prepareTitlePreview to omit one external icon in each variant. First run
  checked the scheduled time, which the source hides when live time exists.
  Replayed the same captured jobs with corrected independent local-time
  assertions for all four live times, line, destination and station. Four
  verified native RMI1 packets, zero clipping. The full and horizontal half
  showed a missing glyph instead of the accessibility symbol. All remain
  diagnostic previews. The replay is historical, including a departure that
  had passed by screenshot time. A five-minute cache is too coarse to
  guarantee fresh departures. Require a freshness policy before rollout.
* Berlin stop 900100003, 25-row cap. Original layouts all blocked on
  external resources. Content icons and logo require separate review.
  Do not disable resource checks.

The JSON file transit-batch-2026-12-26.json counts only the corrected Vienna
replay and original Berlin run. Automated passes are distinct from manual
review. Both runs used separate network-denied guests per job with TZ set
by the operator. Temporary sessions stopped and snapshot deleted.

The SDK batch CLI accepts PLUGIN_RENDER_TIME_ZONE for a single-zone lab
batch (UTC, Europe/Vienna or Europe/Berlin). Leave unset for the existing
environment default. This controls process-local date formatting only.
The compatibility namespace still has a static UTC offset. Do not assume
templates doing manual offset math are supported. The SDK path was tested
with a simulated guest. Real Chromium runs used the equivalent process TZ.
