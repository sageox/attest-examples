---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on the \"{first}\" with real commands"
---

# Business Action: Turn one light on

Tools > Actions: **Light: Turn on**, waited for.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-light-on
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: commandLights
    body:
      first: $FIRST
      state: "on"
    assert:
      - expr: '.data.done == true'
        check: the light came on
```
