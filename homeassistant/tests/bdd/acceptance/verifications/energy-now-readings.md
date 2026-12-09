---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the current power, gas flow and water flow"
---

# Verification: Power, gas flow and water flow right now

The Now view's badges read what the sensors report: 100 W, 0.4 m³/h and 6 L/min.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-now-readings
operations:
  - call:
      surface: web
      module: energy
      verb: nowShown
    assert:
      - expr: '.data.power == 100'
        check: the current power shows the power sensor's 100 W
      - expr: '.data.gasFlow == 0.4'
        check: the gas flow shows the flow sensor's 0.4 m³/h
      - expr: '.data.waterFlow == 6'
        check: the water flow shows the flow sensor's 6 L/min
```
