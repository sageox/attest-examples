---
doc-audience: human
status: validated
aliases:
  verification:
    - "Home Assistant should call the sun's next dawn \"{name}\""
---

# Verification: What Home Assistant calls the next dawn

The name Home Assistant gives the Sun's "Next dawn" sensor, which it translates into its own language when it starts. Read from its REST state (read-only).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-general-sun-named
operations:
  - call:
      surface: web
      module: system-general
      verb: entityCalled
    body:
      entity: sensor.sun_next_dawn
      name: $NAME
    assert:
      - expr: '.data.matches == true'
        check: Home Assistant names the sensor in its own language
```
