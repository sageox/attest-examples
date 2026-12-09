---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Updates"
---

# Business Action: Open Updates

Settings > System > Updates.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: updates-open-updates
operations:
  - call:
      surface: web
      module: updates
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: Updates opened
```
