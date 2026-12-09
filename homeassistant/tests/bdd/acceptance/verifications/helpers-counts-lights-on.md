---
doc-audience: human
status: validated
aliases:
  verification:
    - "the helper \"{helper}\" should show the number of lights on in Home Assistant"
---

# Verification: The sensor counts the lights on

Reads the sensor and the lights the way Home Assistant reports them, in one read, until the sensor shows how many are on.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-counts-lights-on
operations:
  - call:
      surface: web
      module: helpers
      verb: countsLightsOn
    body:
      helper: $HELPER
    assert:
      - expr: '.data.matches == true'
        check: the sensor shows the number of lights on
```
