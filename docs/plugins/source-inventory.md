# RE:MIND Plugin Store — controlled source inventory

## Result, 24 December 2026

The offline candidate policy (#1694) selected 145 entries from 369 catalog
records at catalog revision `fc60296db9568b4cd7f49398c82dd4891f3e7ab2`.
There were 128 distinct repository URLs; 124 repositories were attempted
after restricting source acquisition to declared MIT code licenses.
Four non-MIT candidates were recorded as pending without acquisition.

The actual restricted-network Vercel Sandbox run (fra1, 1 vCPU, 2 GB,
ephemeral, no routes or credentials) returned 145 classifications:

| Result | Entries | Meaning |
| --- | ---: | --- |
| Data broker required | 102 | 95 polling, 3 webhook, 3 static with an integration/transform, 1 unknown strategy |
| Static candidate | 6 | 24 original native layout variants passed the structural checks; not rendered by this run |
| Static review required | 4 | Unsupported screen option, active markup or template filesystem access |
| Media rights pending | 16 | Metadata indicates a rights-sensitive subject, not a blanket clearance or a denial |
| Source review pending | 17 | Includes four licenses outside the current MIT verifier |

128 entries have a pinned commit and verified canonical MIT code-license
text/digest. The remaining 17 need manual or automated follow-up:
five license-text mismatches, four other license policies, three ambiguous
recipe directories, two nested licenses, one ambiguous root license, one
recipe-ID mismatch, and one clone/inspection failure. A mismatch is not
evidence of infringement. The report is metadata-only and not an
installable/publishable registry. See [the machine-readable inventory](source-inventory-2026-12-24.json).

Six structural candidates: School Timetable, Elegant Countdown Countup
Display, Book Club Planner, Sleepy Time!, Low Expectations and Bears
Football. These are discovery names, not curated store listings. Two were
previously lab-rendered; four have not yet been rendered or rights-reviewed.
Every candidate still requires specific review of source, assets, data,
attribution and the exact revision before a rendering job. The broad
media-name/asset-reference heuristics are **not** exhaustive license proof.

## Re-run and separation

1. Export the 145 candidate objects from the offline catalog policy.
   Fields are `status: "candidate"`, `key`, `name`, `repository`,
   `declaredLicense`. Optional hints: `sourceHint` (relative archive
   entry path with the enclosing archive directory removed) and
   `upstreamRecipeId` (numeric original catalog ID). Only derive hints
   from the same catalog snapshot; never use archive or screenshot URLs.
2. Copy the trusted renderer tools and manifest into a dedicated
   short-lived acquisition sandbox. Install pinned dependencies with
   `npm ci --ignore-scripts --no-audit --no-fund`, then restrict outbound
   network to github.com. No credentials, mounts, public ports or
   repository-provided commands. Run as the unprivileged sandbox user.
3. In `workers/plugin-renderer`:
   ```sh
   node tools/acquire-inventory.mjs candidates.json inventory.json
   ```
   The importer validates the entire manifest before fetching, deduplicates
   repositories, shallow partial-clones without checkout, avoids hooks,
   submodules and credential helpers, permits at most four concurrent
   repositories and caps git/inspection time and source/tree/blob sizes.
   It reads license/settings and, only for static candidates, bounded
   original layout markup by pinned Git object. It never loads asset URLs
   or executes recipes, transforms, Liquid, JavaScript or browser code.
   Temp clones are removed. Incomplete or failed acquisitions remain pending.
4. Export only the inventory (IDs, pins, license digests, reason codes and
   shape metadata) and stop the sandbox. The run used 119 seconds of
   sandbox wall time and was stopped after the verified report transfer.
5. Rights-reviewed static inputs may be prepared with the existing
   `prepare-reviewed.mjs` gate. Reacquire the exact recorded commit,
   independently check rights/digests and supply synthetic fixture
   settings/data, then run in a separate **deny-all** isolated renderer
   (not the acquisition sandbox). Native-size preview, geometry/readability
   and rights gates still apply. No raw upstream preview image is copied.
6. The broker group needs a bounded service for allowed external APIs,
   schema/fixture data normalization, freshness, caching and user-scoped
   authorization. Do not execute upstream serverless transforms in the
   acquisition sandbox, broker or renderer. The broker is the next
   engineering milestone, not implemented by this change.

This is offline engineering only. No app UI, production registry, data
broker, user accounts, device firmware, OTA release or pilot behavior changes.
