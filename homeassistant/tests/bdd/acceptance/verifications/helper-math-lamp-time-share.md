---
doc-audience: human
status: validated
aliases:
  verification:
    - "the time the lamp \"{lamp}\" was on should be a share of the hour that matches its share reading"
---

# Verification: lamp time share

time (hours) times 100 equals the ratio (percent) for a one-hour window.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-lamp-time-share
operations:
  - call:
      surface: web
      module: helper-math
      verb: lampTimeAndShare
    body:
      lamp: $LAMP
    assert:
      - expr: '.data.matches == true'
        check: "time on and share of the hour disagree about the same window"
```
