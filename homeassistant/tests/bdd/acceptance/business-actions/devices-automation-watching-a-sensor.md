---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation_name}\" that watches the \"{sensor}\""
---

# Business Action: An automation that watches a sensor

Saved from YAML in the automation editor: a numeric-state trigger on the sensor, far below anything the demo reports, so it never fires. Named with a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: devices-automation-watching-a-sensor
operations:
  - call:
      surface: web
      module: devices
      verb: automationWatching
    body:
      name: $AUTOMATION_NAME
      sensor: $SENSOR
    assert:
      - expr: '.data.saved == true'
        check: the automation was saved
```
