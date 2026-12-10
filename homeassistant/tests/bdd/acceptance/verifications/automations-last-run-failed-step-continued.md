---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see in the automation's last run that the thermostat step failed and the light step still ran"
---

# Verification: The failed step did not stop the run

The trace of this automation's latest run shows the thermostat step with an error, and the light step after it executed anyway.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-last-run-failed-step-continued
operations:
  - call:
      surface: web
      module: automations
      verb: lastRun
    body:
      steps:
        - "Set thermostat target temperature, error"
        - "Turn off light, executed"
    assert:
      - expr: '.data.traced == true'
        check: Home Assistant recorded a run of this automation
      - expr: '.data.seen[0] == true'
        check: the thermostat step is shown as failed
      - expr: '.data.seen[1] == true'
        check: the light step still ran after the failure
```
