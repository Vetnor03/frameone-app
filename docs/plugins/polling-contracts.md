# Plugin Store — first 39 polling contracts

## Actual acquisition and structural inspection, 24 December 2026

From the 145-source inventory (#1698), choose the 39 polling candidates
with neither declared transforms nor authorization. In the restricted
acquisition VM (no credentials, provider calls, public routes, checkout
or recipe execution), exactly 36 source repositories were reacquired
at the prior pinned revisions and the root MIT code-license digests were
re-verified. The first scan revealed an implementation typo; the report
below is from the corrected full rerun with verified transfer digest.

| Contract status | Entries |
| --- | ---: |
| Declarative contract candidate | 10 |
| Contract/feature extension review | 15 |
| Credentials or destination review | 14 |
| Source acquisition pending | 0 |

Classification is a conservative syntax/metadata heuristic, NOT a claim
that a URL is authorized, public, JSON, safe or sufficiently reviewed.
Only fixed HTTPS hosts, recognized GET/path/query types, and bounded
simple parameter/date expressions can become candidates. Headers, body,
complex URL templates, potentially private/authenticated destinations and
unsupported screen settings are held; no actual URLs, header values,
credentials, raw source snippets or provider content appear in the output.
Every row remains non-publishable and rights-review pending.

All 156 shape slots (39 × 4 native sizes) were inspected:

| Original native layout result | Slots |
| --- | ---: |
| Structural pass (not rendered) | 46 |
| Blocked: template file-access or named partial syntax | 76 |
| Blocked: active markup | 28 |
| Missing original variant | 6 |

See [machine-readable classifications](polling-contracts-2026-12-24.json).
The repeated blocker suggests a general safe in-memory named-partial
compatibility layer as the next high-leverage milestone, not per-plugin
rewrites. Actual filesystem access, arbitrary include/layout and scripts
must stay blocked.

Run in the same dedicated credential-free, GitHub-only acquisition VM
described in source-inventory.md, with the 39 previously pinned inventory
rows as the input JSON (status data_broker_required, strategy polling,
hasTransforms false, requiresAuthorization false):

```sh
cd workers/plugin-renderer
npm ci --ignore-scripts --no-audit --no-fund
node tools/acquire-polling-contracts.mjs pinned-candidates.json contracts.json
```

The importer validates the whole manifest, deduplicates repositories,
performs shallow partial clone without checkout or hooks and reacquires
the exact commit if necessary. It bounds concurrency and execution time;
removes temporary clones; verifies the pinned license bytes; and emits
metadata only. It never executes Liquid or contacts the data endpoints.

## Real layout lab: Brisbane Bin Collection

Source: https://github.com/alisterscott/trmnl-bne-bin/tree/70fcdaeb2f774bf3998a954105ba2c5a4edf8e01
(MIT license, original author attribution retained; pinned license digest
in source inventory). The shared layout explicitly attributes its inline
Material Design Icons to Pictogrammers and links the upstream license;
the [icon license documentation](https://pictogrammers.com/docs/general/license/)
identifies Apache 2.0 for those icons subject to the individual notices.
Lab-only review; no store publication, external assets or copied upstream
source/preview binaries committed here.

The separate fixture preparation CLI reacquired the exact pin and used
the generic broker with two synthetic source responses, zero provider
network calls, a fictitious street/suburb and a fixed test date.
`prepareBrokeredRecipe` produced four original native-size jobs, without
any individual markup changes. The actual provider URL includes complex
Liquid and remains contract-extension review; this is not a live Brisbane
API integration.

Original isolated browser worker blocked all four. A separate deny-all
Liquid diagnosis identified an invalid range-syntax tokenization error
caused by parenthesized Boolean predicates in shared markup. A generic
normalizer now removes explicit grouping only for simple, associative
AND-only or OR-only expressions (never mixed precedence, dynamic tags,
ranges, raw/comment, filters, or file paths). The same original recipe
inputs are used. Liquid syntax/filter failures are now reported with
bounded reason codes rather than arbitrary source text. The existing
filesystem/active-markup/network guards remain unchanged.

### Corrected real-browser render results

After the generic compatibility change, all four original variants were
rendered by Chromium in four separate fresh deny-all sandbox guests.
The prepared fixture job bundle reproduced digest
`3b5bf8bdfbde1c915a77ff8c29fefa9819fa3170b1c5f3bbcc863c6ffba49bc2`.

| Variant | Native pixels | RMI1 bytes | Result |
| --- | ---: | ---: | --- |
| Full | 800 × 480 | 48,016 | lab_pass |
| Horizontal half | 792 × 232 | 22,984 | lab_pass |
| Vertical half | 392 × 472 | 23,144 | lab_pass |
| Quadrant | 392 × 232 | 11,384 | lab_pass |

All four matched expected text and had zero clipped text nodes. The host
verified transfer digests, RMI1 geometry, packet length, CRC and content
hash. Host previews were independently reconstructed from the ink plane,
not decoded from a guest image. Visual inspection found legible labels and
intact icons, with the original small footer and generous whitespace in
some variants; this is a lab compatibility result, not a design approval.
See [verified render metadata](brisbane-render-2026-12-24.json).
No provider service was contacted, no recipe is published, and no
firmware, deployment or pilot device was changed. Temporary render guests
were stopped and the runtime snapshots deleted.

Local regression tests: renderer 25/25, broker 11/11, controller 7/7.
