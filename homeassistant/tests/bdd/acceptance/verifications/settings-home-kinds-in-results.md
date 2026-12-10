---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see matching devices, entities and areas in the Settings search results"
---

# Verification: The search finds devices, entities and areas

The open search shows a "Devices", an "Entities" and an "Areas" section, each
with at least one result matching the words searched for.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-home-kinds-in-results
operations:
  - call:
      surface: web
      module: settings-home
      verb: kindsInResults
    assert:
      - expr: '.data.devices == true'
        check: a matching device is offered
      - expr: '.data.entities == true'
        check: a matching entity is offered
      - expr: '.data.areas == true'
        check: a matching area is offered
```
