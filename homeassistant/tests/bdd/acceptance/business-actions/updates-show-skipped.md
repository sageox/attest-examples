---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} shows the skipped updates"
---

# Business Action: Show the skipped updates

Updates menu > Show skipped updates.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: updates-show-skipped
operations:
  - call:
      surface: web
      module: updates
      verb: showSkipped
    assert:
      - expr: '.data.shown == true'
        check: the skipped updates are shown
```
