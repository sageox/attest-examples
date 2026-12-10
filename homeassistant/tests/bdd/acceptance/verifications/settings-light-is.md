---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{light}\" light {light_state}"
---

# Verification: The light is on or off

Opens the light and reads the state it shows. `light_state` is `on` or `off`.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-light-is
operations:
  - call:
      surface: web
      module: settings
      verb: lightIs
    body:
      name: $LIGHT
      state: $LIGHT_STATE
    assert:
      - expr: '.data.matches == true'
        check: the light is actually in the state that was asked for
```
