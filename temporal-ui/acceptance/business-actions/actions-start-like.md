---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts one like it as \"{id}\", with the input {input}"
---

# Business Action: Start a copy of the open workflow, under a new ID

From the workflow's page: More Actions, Start Workflow Like This One, which
copies its type, task queue and input into the form.

Gives the copy its own Workflow ID, edits the copied JSON into `input` by
typing in place, and clicks Start Workflow once.

**Fails when:** the form holds another input than the one given, or the
page does not confirm the start.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: actions-start-like
operations:
  - call:
      surface: web
      module: actions
      verb: startLike
    body:
      id: $ID
      input: $INPUT
    assert:
      - expr: '.status == "completed"'
        check: the form opened with the copy and took the edits
      - expr: '.data.asGiven == true'
        check: the form to hold the input given
      - expr: '.data.outcome == "started"'
        check: the page to confirm the workflow started
```
