---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the steps the assistant took to answer"
---

# Verification: The steps the assistant took

"Show details" under the answer lists the tools the assistant called.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: assist-dialog-steps-shown
operations:
  - call:
      surface: web
      module: assist-dialog
      verb: stepsShown
    assert:
      - expr: '.data.stepsShown == true'
        check: the answer shows at least one step the assistant took
```
