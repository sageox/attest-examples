# What these scenarios show on Wasteland d5d969e

Each `@bug` scenario states what a user should get. Beside it is a `@control` that differs in one thing, and passes; the two share a tag. Five files under [`acceptance/features/`](acceptance/features/) hold a pair each. The sixth, `edit-on-main.feature`, is a `@bug` scenario whose control is the first scenario of `edit-description.feature`, which carries its tag too. A `@bug` failure counts only when its control passed in the same run and every step before the final check passed. A failure anywhere earlier, such as a timeout during setup, is not a reproduction.

This example is not affiliated with the Wasteland project. Every result below comes from runs against Wasteland `d5d969ec5be2579af2dc59e705bb9669bd695421`, built unmodified, through its own hosted e2e servers (PR mode, actors `alice`, `bob`, `charlie`). Nothing was tried on another revision, in wild-west mode, or against wasteland.dev.

```mermaid
flowchart LR
    S["Same steps, one difference"] --> C["@control"]
    S --> B["@bug"]
    C --> P["passes: the fixture and the steps work"]
    B --> F["fails at its last check: the check names what Wasteland did"]
```

## The six

| # | Journey | `@control` | `@bug` fails with | Verdict on d5d969e |
|---|---|---|---|---|
| 1 | Clear a description | passes: a replaced description, on a job not merged yet, stays after a reload | `no description after clearing it and reloading: .data.description == "" but got "Run make setup first"` | Reproduced |
| 2 | Switch status filters | passes | `only this job listed once every answer arrived: .data.jobs == "Fix the flaky test" but got "Write the release notes"` | Reproduced |
| 3 | Keep keyboard selection | passes | `the page of the selected job after Enter: .data.page == "Fix the flaky test" but got "the board"` | Reproduced |
| 4 | Clear a profile search | passes | `no profile listed under an empty field: .data.listed == "no one" but got "@alice"` | Reproduced |
| 5 | Search a populated board | passes | `the board to say no job matches the search: .data.says == "says no job matches the search" but got "invites the first post"` | Reproduced |
| 6 | Edit a job already on the board | control 1 passes: the same edit, of a job not merged yet | `the description saved before the reload: .data.description == "Run make bootstrap first" but got "Run make setup first"` | Reproduced: PR mode discards the edit, `internal/sdk/mutate.go:86` |

### What each `@bug` scenario establishes before its last check

| # | Steps that pass first | What the last check reads |
|---|---|---|
| 1 | The job is only on Alice's fork branch, not merged; the update returns 200 and the edit form closes; the job's page loads again | The description under the title |
| 2 | The board's request for open jobs is held at the gate; Bob switches to claimed and sees only the claimed job; the held answer (200) reaches the browser | The board, once every answer is on screen: the open job is listed and the filter still shows "claimed" |
| 3 | J selects the second job; the board's own 30-second refresh reaches the browser in a visible tab and the screen settles | The page after Enter: the browser stays on the board |
| 4 | The lookup for "alice" is held; Bob clears the field and 1.2 s pass, beyond the 300 ms debounce; the held answer (200) reaches the browser | The field (blank) and the profiles listed under it (`@alice`) |
| 5 | The board lists the job; the search for "no-such-job" is typed | The board's message: "No items found. The wanted board is empty. Post the first item to get started." |
| 6 | The job is merged into the commons; the update returns 200, carries the new text, and the edit form closes; the job's page loads again | The description under the title |

The gate's record of each held answer is in the step's evidence: when it was received, held, released and handed to the browser.

## Why scenarios 1 and 6 fail

Hosted Wasteland runs in PR mode, its default (`internal/hosted/authservice_server.go:180`). A post or an edit is written to the author's fork branch `wl/<rig>/<job>` and offered to the commons as a pull request. Until it is merged, a job exists only on that branch.

```mermaid
flowchart LR
    E["Alice edits the description"] --> W["written to wl/alice/&lt;job&gt;"]
    W --> Q{"job's status on main<br/>= status on the branch?"}
    Q -->|"not merged: no status on main"| K["branch kept<br/>edit stays (control 1)"]
    Q -->|"merged and open: open = open"| D["branch deleted<br/>edit gone (scenario 6)"]
```

- **6: an edit of a merged job is discarded.** After writing an edit, `mutatePR` (`internal/sdk/mutate.go:86`) deletes the branch whenever the job's status there equals its status on main. That cleanup was written for Unclaim; its one test, `TestAutoCleanup_PR` (`internal/sdk/lifecycle_test.go:471`), covers claim then unclaim. `Client.Update` (`internal/sdk/mutations.go:400`) goes through the same `mutatePR`, and an edit of the title or description leaves an open job open, so for every merged job the cleanup fires. Asked directly, the hosted API answers that update `200` with `"hint": "reverted — branch cleaned up"`, and the job reads as before. A job not merged yet has no status on main, so the cleanup cannot fire: that is control 1, which passes.
- **1: clearing sends nothing to clear.** On a job not merged yet, where edits do keep, the PATCH the form sends when the field is empty carries no `description` field at all (`sentDescription: "no description field"` in the step's evidence): `WantedForm.tsx:93` sends `description.trim() || undefined`. The server would drop it anyway: `UpdateWantedDML` (`internal/commons/commons.go:789`) sets the description only when it is not empty.

## The runs

Both runs from fresh fixtures, all eleven scenarios, one at a time, on 2026-12-10:

| Run | Result | Wall clock |
|---|---|---|
| `run_mxi3o21y-f14d181a8fa1cd6c` | All five controls pass; all six `@bug` scenarios fail, each at the check listed above, after every earlier step passed | about 3 minutes |
| `run_mxi3rl2h-dc11d0bb14a3ebbb` | The same, scenario for scenario | about 3 minutes |

Before scenario 1 was split, the ten scenarios then in this example were also run twice against a local build of the same commit with small frontend fixes for 2 to 5 (`WASTELAND_SRC`; the fixes are not part of this example). The four `@bug` scenarios passed in both runs and the controls kept passing. No fix for 1 or 6 has been tried.

## Limits

- One revision, PR mode only, one machine (Apple Silicon, Shuru microVM, Chromium from Attest's session image).
- Scenario 1 and control 1 seed their job onto Alice's fork branch with an open pull request, the state a post leaves in PR mode, the way Wasteland's own `web/e2e/pr-overlay-lifecycle.e2e.ts` seeds branches. The Post form itself is not exercised.
- Scenario 4's lookup is answered by the fixture, not by DoltHub's `hop/the-pile` (see README). The page receives the same JSON shape.
- Scenario 5 accepts any no-results message that mentions a match or the search; it does not prescribe wording.
- Scenario 3 relies on the board's own refresh, so it takes about 40 s and needs the tab visible, which the step checks.
