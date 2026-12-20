---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} is told why the order refused: \"{message}\""
---

# Verification: The workflow refused the Update, and said why

Reads the Send an Update dialog: on a refusal it stays open and shows the
workflow's own reason.

**Fails when:** the dialog closed, or shows another reason or none.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: actions-update-refused
operations:
  - call:
      surface: web
      module: actions
      verb: updateAnswer
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.open == true'
        check: the dialog to stay open on a refusal
      - expr: '.data.refusal == $MESSAGE'
        check: the dialog to show the workflow's reason
```
