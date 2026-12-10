---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} closes the \"{cover}\" and switches off the \"{device}\" again"
---

# Business Action: Close the window and switch the device off again

Puts both back as the scenario found them, from their details: the window closed, the device off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logbook-close-window-and-switch-off
operations:
  - call:
      surface: web
      module: logbook
      verb: closeCoverAndSwitchOff
    body:
      cover: $COVER
      device: $DEVICE
    assert:
      - expr: '.data.closed == true'
        check: the window is closed again
      - expr: '.data.off == true'
        check: the device is off again
```
