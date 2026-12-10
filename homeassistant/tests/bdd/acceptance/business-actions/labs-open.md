---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Labs in Settings"
---

# Business Action: Open Labs in Settings

Settings > System > Labs, the list of preview features an owner can try.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labs-open
operations:
  - call:
      surface: web
      module: labs
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: Labs opened
```
