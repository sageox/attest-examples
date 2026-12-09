---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{light}\" is on"
---

# Verification: The light is on

The light's own dialog shows it on (its brightness), not Off.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-light-is-on
operations:
  - call:
      surface: web
      module: automations
      verb: lightState
    body:
      light: $LIGHT
    assert:
      - expr: '.data.on == true'
        check: the light is on; if it still shows Off, the automation did not run its action
```
