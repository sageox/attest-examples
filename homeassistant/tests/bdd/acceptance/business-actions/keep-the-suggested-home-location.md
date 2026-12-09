---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} keeps the suggested home location"
---

# Business Action: Keep the suggested home location

Accepts the location Home Assistant suggests on the map, without searching.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: keep-the-suggested-home-location
operations:
  - call:
      surface: web
      module: onboarding
      verb: confirmLocation
    assert:
      - expr: '.data.confirmed == true'
        check: the wizard moved on to the country question
```
