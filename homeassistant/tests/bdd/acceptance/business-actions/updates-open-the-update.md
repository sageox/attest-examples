---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the update"
---

# Business Action: Open the update

Its row in the Updates list opens its dialog.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: updates-open-the-update
operations:
  - call:
      surface: web
      module: updates
      verb: openTheUpdate
    assert:
      - expr: '.data.opened == true'
        check: the update dialog opened
```
