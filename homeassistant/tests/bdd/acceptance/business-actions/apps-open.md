---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Apps"
---

# Business Action: Open Apps

Settings > Apps: the installed apps.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: apps-open
operations:
  - call:
      surface: web
      module: apps
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: the Apps screen opened
```
