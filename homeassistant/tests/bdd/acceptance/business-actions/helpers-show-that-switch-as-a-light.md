---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes that switch show up as a light"
---

# Business Action: Show that switch as a light

Helpers > Create helper > Change device type of a switch: the switch, Light, Submit.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-show-that-switch-as-a-light
operations:
  - call:
      surface: web
      module: helpers
      verb: showThatSwitchAsLight
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the light
```
