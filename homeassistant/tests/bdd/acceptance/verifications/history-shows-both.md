---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the history of \"{first}\" and \"{second}\" for today"
---

# Verification: Both devices have a history drawn

History, as narrowed now, draws a row for each device.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: history-shows-both
operations:
  - call:
      surface: web
      module: history
      verb: showsBoth
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.both == true'
        check: both devices' history is drawn
```
