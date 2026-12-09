---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} stops skipping the update"
---

# Business Action: Stop skipping the update

Opens the skipped update and presses Clear skipped. Skips survive restarts, so this is how a scenario that skips puts the update back.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: updates-stop-skipping
operations:
  - call:
      surface: web
      module: updates
      verb: clearSkip
    assert:
      - expr: '.data.cleared == true'
        check: the skip was cleared
```
