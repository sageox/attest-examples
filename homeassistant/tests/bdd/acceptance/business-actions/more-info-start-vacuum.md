---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts the \"{vacuum}\" cleaning"
---

# Business Action: Start the robot vacuum

Presses Start in the vacuum's details.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-start-vacuum
operations:
  - call:
      surface: web
      module: more-info
      verb: startVacuum
    body:
      device: $VACUUM
    assert:
      - expr: '.data.started == true'
        check: Home Assistant reports the vacuum cleaning
```
