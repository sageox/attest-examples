---
doc-audience: human
status: validated
aliases:
  verification:
    - "the time the lamp \"{lamp}\" was on should stand still while it is off"
---

# Verification: lamp time stands still

The time reading, watched for four seconds.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-lamp-time-stands-still
operations:
  - call:
      surface: web
      module: helper-math
      verb: lampTimeStandsStill
    body:
      lamp: $LAMP
    assert:
      - expr: '.data.stood == true'
        check: "the time on kept growing while the lamp was off"
```
