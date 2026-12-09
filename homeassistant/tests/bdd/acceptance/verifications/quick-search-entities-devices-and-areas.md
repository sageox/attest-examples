---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see matching entities, devices and areas in the results"
---

# Verification: Entities, devices and areas match

The results hold an Entities, a Devices and an Areas section.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: quick-search-entities-devices-and-areas
operations:
  - call:
      surface: web
      module: quick-search
      verb: sectionsShown
    assert:
      - expr: '.data.entities == true'
        check: entities match the search
      - expr: '.data.devices == true'
        check: devices match the search
      - expr: '.data.areas == true'
        check: areas match the search
```
