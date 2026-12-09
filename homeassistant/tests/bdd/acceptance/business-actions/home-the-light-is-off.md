---
doc-audience: human
status: validated
aliases:
  fast:
    - "the \"{light}\" are off"
---

# Business Action: The light is off

Makes sure the named light starts the scenario switched off, with its own switch on the Lights dashboard.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: home-the-light-is-off
operations:
  - call:
      surface: web
      module: overview
      verb: ensureLightOff
    body:
      light: $LIGHT
    assert:
      - expr: '.data.off == true'
        check: the light is off before the owner switches it on
```
