---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} picks Quick reload in the restart menu"
---

# Business Action: Quick reload from the restart menu

Settings > System, the power icon, Quick reload: Home Assistant checks the
files first; what it answers is noted.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-quick-reload
operations:
  - call:
      surface: web
      module: config-access
      verb: quickReload
    assert:
      - expr: '.data.answered == true'
        check: "Home Assistant answered the reload"
```
