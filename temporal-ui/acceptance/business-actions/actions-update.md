---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sends it the Update \"{name}\""
---

# Business Action: Send the open workflow an Update

From the workflow's page: More Actions, Send an Update, pick or type the
Update's name, submit with no payload. Waits for the workflow's answer: the
page says "Update successful", or the dialog shows why the workflow refused.

**Fails when:** the dialog does not open, or the Web UI's API does not
answer the Update. The checks that follow say whether it was accepted.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: actions-update
operations:
  - call:
      surface: web
      module: actions
      verb: update
    body:
      name: $NAME
    assert:
      - expr: '.status == "completed"'
        check: the Send an Update dialog opened and took the Update's name
      - expr: '.data.answered == "200"'
        check: the Web UI's API to answer the Update
```
