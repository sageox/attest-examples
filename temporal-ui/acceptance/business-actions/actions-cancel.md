---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} requests cancellation of it"
---

# Business Action: Request cancellation of the open workflow

From the workflow's page: Request Cancellation, then Confirm. Done when the
page says "Workflow canceled." Unlike Terminate, the workflow hears the
request and runs its own cleanup before it stops.

**Fails when:** the dialog does not open, or the page never confirms. The
run record names what the Web UI's API answered the write.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: actions-cancel
operations:
  - call:
      surface: web
      module: actions
      verb: cancel
    assert:
      - expr: '.status == "completed"'
        check: the Cancel Workflow dialog opened and took the confirmation
      - expr: '.data.confirmed == true'
        check: the page to confirm the cancellation was sent
```
