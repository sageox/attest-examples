---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still see the {control} control on the device's page after the reload"
---

# Verification: The control is still drawn after a reload

Waits up to 15 s, without touching the device, for the page to draw its number or select control again. Replays frontend#53467, where they stayed missing until the device next changed state.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-control-still-shown
operations:
  - call:
      surface: web
      module: devices
      verb: controlStillShown
    body:
      control: $CONTROL
    assert:
      - expr: '.data.shown == true'
        check: the control came back by itself after the reload
```
