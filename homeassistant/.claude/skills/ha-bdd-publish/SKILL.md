---
name: ha-bdd-publish
description: Publish the Home Assistant example's last test to SageOx with the example runner. Use for "publish the run", "publish the Home Assistant report", or a failed or interrupted publish.
---

# Publish the Home Assistant runs to SageOx

**Every run of the last test, frozen as it finished, published as-is.** A
published report describes exactly the run that produced it, never today's
checkout. Published reports are public.

## Before the first publish (once per machine)

| Need | Check | Fix |
|---|---|---|
| A finished test | `.attest/last-test.json` lists its run ids | `./example homeassistant test` (see **ha-bdd-run**) |
| SageOx sign-in | `ox status` | `ox login` |
| The right to publish | You are an admin of the destination team | Ask a team admin; the team is this example's entry in the repository's `examples.json` |

## Publish

From the repository root:

```bash
./example homeassistant publish
```

- A test is up to three runs (parallel, restart, known failures). Publish sends
  **all of them**, in order; the newest run alone is only the known-failures
  pass.
- Publish **right after** the test. The export records the Home Assistant
  version from `.ha/<project>/instance.json`, which the next `ha:reset`
  overwrites.
- Finish with one unfiltered test before calling a release green: a test
  narrowed with `--tag` or a feature path publishes only what it ran.

<details>
<summary>What publish does, and where the files land</summary>

- `npm run export` (`scripts/export-run.mjs`) freezes each run in
  `.attest/last-test.json` into `.attest/exports/<run-id>` and prints one
  export directory per line. `npm run export -- run_<id>` freezes the runs you
  name instead.
- The runner then runs `ox attest publish --from <export> --out
  .attest/publications/<run-id> --repo <sageox_repo_id>` for each line.
- Both directories are gitignored. The publication directory holds the resume
  journal.

</details>

## When publish fails

| Output | Meaning | Do |
|---|---|---|
| `no .attest/last-test.json` | No test has run in this checkout | Run the test first |
| `has no run-report.json: the run did not finish` | A listed run was interrupted | Re-run the test; never publish around it |
| Interrupted upload | The journal kept progress | Re-run the **same** command; it resumes |
| Permission refused | Not signed in, or not an admin of the destination team | `ox login`, or ask a team admin |

## Rules

- **Never rebuild a report from the checkout.** A run already exported is
  published as it is; no export means re-run the scenarios, not re-create one.
- **Never publish a run you did not watch finish.** Name each run id and its
  verdict when you report a publish.
- **Report skipped and failed scenarios as such.** A partial test is published
  only if someone decided to, and says so.
- **Reports are public.** Look at what a scenario's screenshots show before
  publishing a scenario you added.
