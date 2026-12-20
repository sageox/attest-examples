---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees the order accept the Update"
---

# Verification: The workflow accepted the Update

Reads the Send an Update dialog after the answer: it closes when the
workflow accepts, and stays open showing the refusal when it does not.

**Fails when:** the dialog is still open, or shows a refusal.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: actions-update-accepted
operations:
  - call:
      surface: web
      module: actions
      verb: updateAnswer
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.refusal == ""'
        check: the dialog to show no refusal
      - expr: '.data.open == false'
        check: the dialog to close once the workflow accepted
```
