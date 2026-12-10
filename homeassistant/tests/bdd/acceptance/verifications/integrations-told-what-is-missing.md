---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be told which answer is missing"
---

# Verification: Told which answer is missing

The setup form says required answers are missing, and the only required field still empty, marked with a star, is the calendar name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-told-what-is-missing
operations:
  - call:
      surface: web
      module: integrations
      verb: toldWhatIsMissing
    assert:
      - expr: '.data.toldMissing == true'
        check: the person learns that the calendar name still has to be filled in
```
