---
doc-audience: human
status: validated
aliases:
  verification:
    - "the schedule \"{schedule}\" should stay on through the handover and switch from brightness {first} to {second}"
---

# Verification: handover held on

Watches the schedule through the seam: never off, brightness switches.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-handover-held-on
operations:
  - call:
      surface: web
      module: helper-math
      verb: handoverHeldOn
    body:
      schedule: $SCHEDULE
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.switched == true'
        check: "the brightness never moved to the second block's value"
      - expr: '.data.neverOff == true'
        check: "the schedule dropped to off at the seam, which would fire the end and off automations"
```
