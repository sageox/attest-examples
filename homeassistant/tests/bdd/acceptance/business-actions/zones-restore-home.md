---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the home location and the size of the home zone back the way they were"
---

# Business Action: Put home back

The home zone's dialog: the latitude, longitude and radius the scenario found, saved.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: zones-restore-home
operations:
  - call:
      surface: web
      module: zones
      verb: restoreHome
    assert:
      - expr: '.data.restored == true'
        check: Home Assistant has the home zone back where and how big it was
```
