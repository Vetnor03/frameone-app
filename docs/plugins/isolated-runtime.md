# Plugin Store — verified isolated execution (2026-12-24)

## Decision

RE:MIND already uses Vercel Pro. For independent plugin template work use
short-lived Firecracker microVMs through Vercel Sandbox, not the Next.js
process, a shared server with customer secrets, or a permanently running VM.
One VM per reviewed render job. The runtime controller is an independent
operator-only package, not an app endpoint/cron or public installation/
publication API. No production variables, schedules, pilot devices, database
or OTA settings are modified.

Official references:
https://vercel.com/docs/sandbox
https://vercel.com/docs/sandbox/pricing

## Verified provider experiment

Used nonpersistent Vercel Sandbox sessions in Frankfurt on the existing
project, with 1 vCPU / 2 GB memory, no exposed ports or mounts, no production
secrets. Trusted dependency and pinned framework installation took place
under restricted egress before recipe data was uploaded. Once provisioning
was complete, the API policy became deny-all. The clean runtime was
snapshotted before receiving any recipe and restored into a separate
nonpersistent job VM with deny-all **from its creation**.

The following were observed, not inferred from the SDK:

- Twelve worker tests passed in the VM; all 24 pinned framework assets
  matched their exact digests.
- In the first attempt, Chromium failed closed because the minimal image
  lacked NSS/NSPR libraries. In the second, the runtime used the matching
  companion libraries from pinned Chromium package 158.0.1. A font render
  initially failed the expected-text check because the fontconfig path
  was missing. Explicit `FONTCONFIG_PATH=/tmp/fonts` fixed the issue;
  this configuration is required in the runtime, not in individual plugins.
- A request to the previously allowed public npm registry failed under
  deny-all. The checked production credential variables were absent.
- Chromium launched without either sandbox-disabling flag. In a synthetic
  browser health test the VM worker reported Seccomp=0, while two renderer
  processes reported Seccomp=2 and NoNewPrivs=1, without a no-sandbox flag.
  This is evidence of the browser's additional process restrictions, not a
  comprehensive penetration test or proof against every exploit.
- The exact unmodified School Timetable wide-half fixture (MIT Alex Baidan;
  revision 792ff1384aa40d134a23aa1e6d108dfec7179250, invented class/lessons)
  produced 792×232 native PNG/RMI1 with expected text and zero clipped nodes.
  SHA-256 matched the earlier local experiment **byte for byte**:
  - PNG: c69d35f11cbf9f936a6f7e361c9ab3ad00979be5280e92976865ccb28647271d
  - RMI1: 9354857ec92f9d117005e0b17dfcfbc1b31fcf04d1e0c2bd5068a4111abf8937
- A synthetic external-image attempt was blocked with `external_resource`.
  The restored VM repeated the same positive render and hashes with no
  network access and without reinstalling dependencies (about 4.4 seconds
  for the shell job including browser extraction, not a load benchmark).
- All four temporary sessions were stopped (one automatically by clean
  snapshot creation). The 1.12 GB temporary snapshot was explicitly deleted.
  Test compute/transfer was metered on the existing Vercel account. No
  runtime VM or snapshot remains running/stored for this experiment. The
  provider's default retention applied because its connector rejected the
  requested shorter expiration; it was manually deleted immediately.

## Reproducible runtime

Use a new trusted builder VM with no job data at all. Upload only pinned
RE:MIND worker/controller runtime sources and install locks under
`/vercel/sandbox`; acquire the public framework commit
db8c6e4e2cf3c20060fe6a488819b78bc8861a10 at
`/vercel/sandbox/framework` (sparse checkout public/css/3.4.8 and
public/fonts). The framework source and separate font licenses remain
attributed; the repository does not redistribute the upstream binaries.
Use trusted package sources only during preparation. No repo-provided
plugin code or live provider data is ever downloaded in the builder.

Run the included `workers/plugin-sandbox-controller/prepare-runtime.sh`
with Bash in that clean builder. It installs lock-pinned worker packages
and browser runtime, validates the assets, extracts companion libraries
and runs offline worker tests. Set network deny-all before creating the
immutable clean snapshot. Keep its ID as **operator config**, not a job
field; use bounded expiration and delete stale snapshots. Never snapshot a
job guest or a VM that has received user/recipe data. Before adopting a new
snapshot, run the egress, expected-text, Chromium restriction and negative
resource smoke tests on a separately restored guest.

To use the controller on an authorized host, run:

```sh
cd workers/plugin-sandbox-controller
npm ci
npm test
```

Host credential/configuration: `PLUGIN_RENDER_SNAPSHOT_ID` is a trusted
approved snapshot. Vercel SDK may authenticate with its host OIDC identity;
outside Vercel, provide `VERCEL_TOKEN`, `VERCEL_TEAM_ID`, and
`VERCEL_PROJECT_ID` on the host only. Do not inject any of these into
the VM. Run `node run-job.mjs < reviewed-job.json` to submit a single
trusted-reviewed static job. Do not expose the command to clients.
The operator must supply a fresh approved snapshot; the experiment's
snapshot was deleted and no production configuration has been set.

The controller uses the SDK to create a deny-all, nonpersistent,
one-vCPU VM with no ports/mounts and a 60-second hard timeout. The shell
command is fixed; job content is uploaded as a bounded private JSON file,
never interpolated into a command. It checks egress/known credential
absence and runs the existing 25-second worker. The host reads only a
bounded result stream, validates source/geometry, length, RMI1 header/CRC
and test diagnostics, and reconstructs a 1-bit PNG from the raw ink plane.
It does not decode a guest-supplied compressed image on the host. All
responses remain non-publishable. Cleanup runs in finally, no automatic
retries are made, and cleanup failure is explicitly returned rather than
claiming success. Provider max lifetime caps unintended residual usage.

Seven controller tests passed with a simulated SDK (including denial of
mounts/guest credentials and cleanup paths). The real cloud tests above
used the connected Sandbox API, including the clean-snapshot restore and
same render bootstrap. The host SDK credential integration has not been
activated against production and was not invoked with a real local token.

## Before bulk validation or installation

The successful isolated lab test is not universal plugin compatibility or
complete security approval. Still pending: an authorized source acquisition
queue and source/asset/data license review for the other 142 candidates;
automatic data and size stress matrices; dark-mode and dynamic-source broker;
approval of a trusted runtime snapshot with dependency/security review;
cost/concurrency limits and a tenant-scoped cache; store registry, settings
and hardware/OTA testing. Keep discovery, execution and public publication
separate. Do not pass the catalog's raw URLs or assertions as authority.
