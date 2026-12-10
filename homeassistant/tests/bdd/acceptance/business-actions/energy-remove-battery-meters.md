---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the meters of the battery \"{battery}\" again"
---

# Business Action: Remove the battery's meters

Both Template sensors this run made for the battery are deleted from their settings.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-remove-battery-meters
operations:
  - call:
      surface: web
      module: energy
      verb: removeMeters
    body:
      battery: $BATTERY
    assert:
      - expr: '.data.removed == true'
        check: the battery's meters are gone
```
