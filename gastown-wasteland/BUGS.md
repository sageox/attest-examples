# What these scenarios show on Wasteland d5d969e

Each file under [`acceptance/features/`](acceptance/features/) is a pair. The `@bug` scenario states what a user should get. The `@control` beside it differs in one thing, and passes. A `@bug` failure counts only when its control passed in the same run and every step before the final check passed. A failure anywhere earlier, such as a timeout during setup, is not a reproduction.

This example is not affiliated with the Wasteland project. Every result below comes from runs against Wasteland `d5d969ec5be2579af2dc59e705bb9669bd695421`, built unmodified, through its own hosted e2e servers (PR mode, actors `alice`, `bob`, `charlie`). Nothing was tried on another revision, in wild-west mode, or against wasteland.dev.

```mermaid
flowchart LR
    S["Same steps, one difference"] --> C["@control"]
    S --> B["@bug"]
    C --> P["passes: the fixture and the steps work"]
    B --> F["fails at its last check: the check names what Wasteland did"]
```

## The five

| # | Journey | `@control` | `@bug` fails with | Verdict on d5d969e |
|---|---|---|---|---|
| 1 | Edit a description | **fails**: a replaced description is back to the old text after a reload | `no description after clearing it and reloading: .data.description == "" but got "Run make setup first"` | **Inconclusive**: the control fails, see below |
| 2 | Switch status filters | passes | `only this job listed once every answer arrived: .data.jobs == "Fix the flaky test" but got "Write the release notes"` | Reproduced |
| 3 | Keep keyboard selection | passes | `the page of the selected job after Enter: .data.page == "Fix the flaky test" but got "the board"` | Reproduced |
| 4 | Clear a profile search | passes | `no profile listed under an empty field: .data.listed == "no one" but got "@alice"` | Reproduced |
| 5 | Search a populated board | passes | `the board to say no job matches the search: .data.says == "says no job matches the search" but got "invites the first post"` | Reproduced |

### What each `@bug` scenario establishes before its last check

| # | Steps that pass first | What the last check reads |
|---|---|---|
| 1 | The update returns 200 and the edit form closes; the job's page loads again | The description under the title |
| 2 | The board's request for open jobs is held at the gate; Bob switches to claimed and sees only the claimed job; the held answer (200) reaches the browser | The board, once every answer is on screen: the open job is listed and the filter still shows "claimed" |
| 3 | J selects the second job; the board's own 30-second refresh reaches the browser in a visible tab and the screen settles | The page after Enter: the browser stays on the board |
| 4 | The lookup for "alice" is held; Bob clears the field and 1.2 s pass, beyond the 300 ms debounce; the held answer (200) reaches the browser | The field (blank) and the profiles listed under it (`@alice`) |
| 5 | The board lists the job; the search for "no-such-job" is typed | The board's message: "No items found. The wanted board is empty. Post the first item to get started." |

The gate's record of each held answer is in the step's evidence: when it was received, held, released and handed to the browser.

## Scenario 1 is inconclusive on this fixture

The control replaces the description, and after a reload the old text is back. The update itself succeeds: the PATCH returns 200, carries the new text, and the form closes. Asked directly, Wasteland's hosted API answers that same update with `"hint": "reverted — branch cleaned up"`.

In PR mode an edit is written to the author's branch, and `mutatePR` (`internal/sdk/mutate.go`) deletes that branch again when the item's `status` equals its status on main. An edit of an open job leaves the status open, so every such edit, a replacement or a clear, is discarded. On this fixture the clear case cannot be told apart from that, which is what the failing control says.

What the run does show for the clear case: the PATCH the form sends carries no `description` field at all (`sentDescription: "no description field"` in the step's evidence).

## The runs

Both runs from fresh fixtures, all ten scenarios, one at a time, on 2026-12-10:

| Run | Result | Wall clock |
|---|---|---|
| `run_mxhzvhx6-7fb60079e72e6f5b` | Controls 2 to 5 pass; control 1 and all five `@bug` scenarios fail, each at the step listed above | about 3 minutes |
| `run_mxhzyupr-371111c70e7ce2ad` | The same, scenario for scenario | about 3 minutes |

To check that a `@bug` scenario can pass, the same ten were also run twice against a local build of the same commit with small frontend fixes for 2 to 5 (`WASTELAND_SRC`; the fixes are not part of this example). The four `@bug` scenarios passed in both runs, the controls kept passing, and pair 1 was unchanged.

## Limits

- One revision, PR mode only, one machine (Apple Silicon, Shuru microVM, Chromium from Attest's session image).
- Scenario 4's lookup is answered by the fixture, not by DoltHub's `hop/the-pile` (see README). The page receives the same JSON shape.
- Scenario 5 accepts any no-results message that mentions a match or the search; it does not prescribe wording.
- Scenario 3 relies on the board's own refresh, so it takes about 40 s and needs the tab visible, which the step checks.
