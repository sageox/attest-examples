---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} turned the switch \"{device}\" on and off again earlier today"
---

# Business Action: A switch went on and off earlier today

Makes a switch of this run's own (a Toggle helper, tagged per run), notes the time, and switches it on and off again from its details.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: logbook-switch-on-and-off-earlier
operations:
  - call:
      surface: web
      module: more-info
      verb: createPlainToggle
    body:
      name: $DEVICE
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the switch
  - call:
      surface: web
      module: logbook
      verb: startFromOff
    body:
      device: $DEVICE
    assert:
      - expr: '.data.off == true'
        check: the switch starts off
  - call:
      surface: web
      module: logbook
      verb: switchOnInDetails
    body:
      device: $DEVICE
    assert:
      - expr: '.data.on == true'
        check: the switch went on
  - call:
      surface: web
      module: logbook
      verb: switchOffInDetails
    body:
      device: $DEVICE
    assert:
      - expr: '.data.off == true'
        check: the switch went off again
```
