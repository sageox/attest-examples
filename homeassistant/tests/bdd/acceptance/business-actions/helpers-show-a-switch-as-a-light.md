---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes the template switch \"{helper}\" show up as a light"
---

# Business Action: Show a switch as a light

The switch's settings > Show as > Light, then Update. Home Assistant adds a light of the same name that drives the switch (a "Change device type of a switch" helper) and hides the switch.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-show-a-switch-as-a-light
operations:
  - call:
      surface: web
      module: helpers
      verb: showAsLight
    body:
      helper: $HELPER
    assert:
      - expr: '.data.lightAdded == true'
        check: Home Assistant added a light for the switch
```
