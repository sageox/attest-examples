---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see in the automation's last run that the button press started it and the light was turned on"
---

# Verification: The last run was the button press turning on the light

The trace of the automation saved in this scenario shows its most recent run: started by the button press, then the light action ran. This ties the light being on to this automation, not to any other one.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-last-run-button-turned-on-light
operations:
  - call:
      surface: web
      module: automations
      verb: lastRun
    body:
      steps:
        - "Button pressed, executed"
        - "Turn on light, executed"
    assert:
      - expr: '.data.traced == true'
        check: Home Assistant recorded a run of this automation
      - expr: '.data.seen[0] == true'
        check: the run was started by the button press
      - expr: '.data.seen[1] == true'
        check: the run turned on the light
```
