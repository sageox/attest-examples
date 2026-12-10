---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts creating a template sensor helper named \"{helper}\""
---

# Business Action: Start a template sensor helper

Helpers > Create helper > Template > Sensor, and names it (with this run's tag). The form stays open.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-start-a-template-sensor
operations:
  - call:
      surface: web
      module: helpers
      verb: startTemplateSensor
    body:
      helper: $HELPER
    assert:
      - expr: '.data.started == true'
        check: the template form is open with the name filled in
```
