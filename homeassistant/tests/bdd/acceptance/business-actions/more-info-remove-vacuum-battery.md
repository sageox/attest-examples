---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the battery reading of the \"{vacuum}\" again"
---

# Business Action: Remove the battery reading again

Deletes the template sensor the scenario linked to the vacuum's device.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-remove-vacuum-battery
operations:
  - call:
      surface: web
      module: more-info
      verb: removeVacuumBattery
    body:
      vacuum: $VACUUM
    assert:
      - expr: '.data.removed == true'
        check: the vacuum is left as the scenario found it
```
