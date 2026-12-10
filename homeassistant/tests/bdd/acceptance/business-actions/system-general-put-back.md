---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the home's name, time zone, units and currency back the way they were"
    - "{persona} clears the country and puts the language back the way it was"
    - "{persona} puts the country and the language back the way they were"
---

# Business Action: Put the general settings back

Every general setting an earlier step changed, set back through the same page to the value it had before the scenario touched it (noted at the first change). The settings belong to the whole installation, so a scenario that changes one ends with this.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: system-general-put-back
operations:
  - call:
      surface: web
      module: system-general
      verb: restore
    assert:
      - expr: '.data.restored == true'
        check: every general setting is back the way the scenario found it
```
