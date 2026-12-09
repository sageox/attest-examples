---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has skipped one of those updates"
---

# Business Action: Skipped one of those updates

Skips "Demo Update with Decimal Progress" from its dialog.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: updates-skipped-one-of-those
operations:
  - call:
      surface: web
      module: updates
      verb: skipOne
    assert:
      - expr: '.data.skipped == true'
        check: the update is skipped
```
