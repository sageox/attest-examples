---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a template switch named \"{helper}\""
---

# Business Action: Have a template switch of this run's own

Create helper > Template > Switch, named with this run's tag; with no templates it simply remembers whether it was turned on or off. A template switch, unlike a toggle, is a real switch, so it can be shown as a light.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: helpers-have-a-template-switch
operations:
  - call:
      surface: web
      module: helpers
      verb: haveSwitch
    body:
      helper: $HELPER
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the switch
```
