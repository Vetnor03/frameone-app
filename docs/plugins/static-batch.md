# Static preview batch, 26 December 2026

Six static candidates from source-inventory-2026-12-24.json. Reacquired
all six pinned revisions from GitHub without checkout and matched all
license digests. Held NFL Team out because the attribution still contains
placeholders and team data/logo inputs need review. No permission to publish
is inferred from these lab checks.

Prepared 20 jobs with unchanged shared and variant templates. Used the
existing isolated worker command via the connected sandbox API, one clean
deny-all VM per job, four concurrent at most. All 24 framework assets were
verified. Checked compressed ink transfer hashes, header, geometry, CRC
and expected text and reconstructed previews on the host. Guests stopped
and temporary snapshot deleted. See static-batch-2026-12-26.json for the
original automated observations, before manual review and the new numeric
guard. The new SDK batch CLI was tested with simulated guests locally.

| Recipe | Full | Wide | Tall | Quarter | Manual disposition |
| --- | --- | --- | --- | --- | --- |
| School Timetable | pass | pass | pass | pass | all four lab previews |
| Countdown | review | review | pass | review | one clipped node in three variants |
| Bookclub Planner | pass | review | pass | pass | hold all for invalid reading goal |
| Sleepy Time | blocked | blocked | blocked | blocked | Liquid syntax, remote images also present |
| Low Expectations | pass | pass | pass | pass | synthetic entry only |

12 automated passes, four reviews and four blocks. Nine previews remain
after holding all Bookclub variants. Its full and tall previews show Infinity
and the quarter shows zero progress. The new visible NaN/Infinity check is a
review heuristic, not a correctness guarantee. No rerun on new firmware or
hardware. Countdown's split-flap lines are intentional CSS. Verify small
text on hardware before approval.

Synthetic inputs (other settings from the pinned defaults):

- School class 5A, year 2026, Maths/Art/English on each weekday. Check Maths.
- Countdown target 2027-03-01, check custom text Spring.
- Book Orbit, author Test, 240 pages from 2026-12-01 to 2027-01-31. Check Orbit.
- Sleepy text Rest, check title Night.
- Low Expectations English with one invented entry, check Quiet morning.

## Repeat with the operator CLI

Use the trusted clean snapshot procedure in isolated-runtime.md. In
workers/plugin-sandbox-controller run `node run-batch.mjs < reviewed-jobs.json`
with the same host-only variables as run-job.mjs. Supply the jobs array from
a reviewed plan, up to 32 distinct revision/variant slots. Preserve upstream
rejections separately. No raw source, user data or PNGs are emitted in the
report. Missing expected text checks force review. The CLI creates metered
temporary VMs. Keep synthetic and modified previews separate. A lab pass is
never an installation or release approval.
