---
doc-audience: human
status: validated
aliases:
  verification:
    - "the setup of the integration \"{integration}\" should not finish"
---

# Verification: The setup does not finish

The incomplete form stays open; there is no success step.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-setup-not-finished
operations:
  - call:
      surface: web
      module: integrations
      verb: toldWhatIsMissing
    assert:
      - expr: '.data.notFinished == true'
        check: an incomplete setup is not saved
```
