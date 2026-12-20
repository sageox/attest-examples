---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sends it the signal \"{signal}\""
---

# Business Action: Send the open workflow a signal

From the workflow's page: More Actions, Send a Signal, choose the signal,
Submit, with no payload. Done when the page says "Workflow signaled."

When the worker reports its signal names, the dialog lists them and the
signal is picked; otherwise it is typed.

**Fails when:** the signal is not offered, or the page never confirms.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: actions-signal
operations:
  - call:
      surface: web
      module: actions
      verb: signal
    body:
      name: $SIGNAL
    assert:
      - expr: '.status == "completed"'
        check: the Send a Signal dialog opened and took the signal
      - expr: '.data.confirmed == true'
        check: the page to confirm the signal was sent
```
