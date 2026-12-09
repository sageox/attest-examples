---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the helper \"{helper}\" so it goes from {min} to {max}"
---

# Business Action: Change a number helper's range

Opens the helper's settings (its dialog's cog), changes the minimum and maximum, and presses Update.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-change-range
operations:
  - call:
      surface: web
      module: helpers
      verb: changeNumberRange
    body:
      helper: $HELPER
      min: $MIN
      max: $MAX
    assert:
      - expr: '.data.updated == true'
        check: Home Assistant saved the new range
```
