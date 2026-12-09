---
doc-audience: human
status: validated
aliases:
  fast:
    - "the \"{light}\" are on"
---

# Business Action: The light is on

Makes sure the named light starts the scenario switched on, using its own
switch on the Lights dashboard. The demo lights start on; this only acts
when an earlier run on the same instance left the light off.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboards-the-light-is-on
operations:
  - call:
      surface: web
      module: dashboards
      verb: ensureLightOn
    body:
      light: $LIGHT
    assert:
      - expr: '.data.on == true'
        check: the light is on before the owner tries to switch it off
```
