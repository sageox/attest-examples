---
doc-audience: human
status: validated
aliases:
  fast:
    - "the switch \"{switch_name}\" was turned on and then turned off earlier today"
---

# Business Action: A switch went on and off earlier

Makes a switch of this run's own (a Toggle helper, tagged per run), then switches it on and off from its details, noting when this began so later steps read exactly these changes.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: more-info-switch-on-then-off-earlier
operations:
  - call:
      surface: web
      module: more-info
      verb: createPlainToggle
    body:
      name: $SWITCH_NAME
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the switch
  - call:
      surface: web
      module: more-info
      verb: onThenOff
    body:
      device: $SWITCH_NAME
    assert:
      - expr: '.data.on == true'
        check: the switch went on
      - expr: '.data.off == true'
        check: the switch went off again
```
