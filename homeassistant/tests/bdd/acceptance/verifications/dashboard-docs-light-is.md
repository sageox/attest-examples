---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the light \"{light}\" {state} in Home Assistant"
---

# Verification: dashboard-docs-light-is

Home Assistant's own state of the light.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-docs-light-is
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: lightIs
    body:
      light: $LIGHT
      state: $STATE
    assert:
      - expr: '.data.matches == true'
        check: the light is in the expected state
```
