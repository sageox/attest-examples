---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns {on} the light made from the template switch \"{helper}\""
---

# Business Action: Turn the light made from a switch on or off

Opens the light's own dialog and flips its switch to on or off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-switch-the-light-made-from-a-switch
operations:
  - call:
      surface: web
      module: helpers
      verb: switchLight
    body:
      helper: $HELPER
      on: $ON
    assert:
      - expr: '.data.done == true'
        check: the light shows the state it was switched to
```
