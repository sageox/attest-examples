---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{light}\" is off"
---

# Verification: The light is off

The light's own dialog shows Off.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-light-is-off
operations:
  - call:
      surface: web
      module: automations
      verb: lightState
    body:
      light: $LIGHT
    assert:
      - expr: '.data.on == false'
        check: the light is off; if it still shows on, the step meant to turn it off never ran
```
