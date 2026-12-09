---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{light}\" should be on in Home Assistant once the timer \"{helper}\" has finished"
---

# Verification: The light came on when the timer finished

Waits up to 30 s, reading what Home Assistant reports: the timer is idle again, the automation it starts has run, and the light is on. The automation having run is what ties the light to the timer, since other scenarios share the light.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-after-the-timer
operations:
  - call:
      surface: web
      module: helpers
      verb: afterTimer
    body:
      helper: $HELPER
      light: $LIGHT
    assert:
      - expr: '.data.finished == true'
        check: the timer ran out
      - expr: '.data.automationRan == true'
        check: the automation started when the timer finished
      - expr: '.data.lightOn == true'
        check: the light is on
```
