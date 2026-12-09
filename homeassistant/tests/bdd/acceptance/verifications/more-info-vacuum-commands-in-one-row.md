---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see start, pause and return home together in one row"
---

# Verification: The vacuum's main commands sit together

Reads the rows of command buttons in the vacuum's details: start/pause (one button that switches between the two) and Return home are in the same row.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: more-info-vacuum-commands-in-one-row
operations:
  - call:
      surface: web
      module: more-info
      verb: vacuumCommands
    assert:
      - expr: '.data.startPauseAndHomeTogether == true'
        check: start/pause and return home share one row of buttons
```
