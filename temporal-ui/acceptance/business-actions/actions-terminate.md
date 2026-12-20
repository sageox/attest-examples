---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} terminates it, giving the reason \"{reason}\""
---

# Business Action: Terminate the open workflow, with a reason

From the workflow's page: More Actions, Terminate, type the reason into the
dialog, confirm. Done when the page says "Workflow terminated."

**Fails when:** the dialog does not open, or the page never confirms. The
run record names what the Web UI's API answered the write, so a refused
request (a CSRF 400, say) shows its cause.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: actions-terminate
operations:
  - call:
      surface: web
      module: actions
      verb: terminate
    body:
      reason: $REASON
    assert:
      - expr: '.status == "completed"'
        check: the Terminate dialog opened and took the reason
      - expr: '.data.confirmed == true'
        check: the page to confirm the workflow was terminated
```
