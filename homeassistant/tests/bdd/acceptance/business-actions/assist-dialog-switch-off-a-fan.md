---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has switched off the \"{device}\" before asking Assist"
---

# Business Action: Switch off a fan before asking Assist

Opens the fan's own dialog and chooses Off on its speed control, unless Home
Assistant already reports it off, so the scenario starts from a known state
whatever an earlier run left behind. Fans only: each kind of device draws a
different control.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: assist-dialog-switch-off-a-fan
operations:
  - call:
      surface: web
      module: assist-dialog
      verb: switchOffFan
    body:
      device: $DEVICE
    assert:
      - expr: '.data.off == true'
        check: Home Assistant reports the fan off before Assist is asked anything
```
