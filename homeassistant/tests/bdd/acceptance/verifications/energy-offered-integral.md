---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be offered to have its energy worked out from its power"
---

# Verification: Home Assistant offers an energy sensor

After Save, Home Assistant asks whether to create an energy sensor that calculates the energy from the device's power.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-offered-integral
operations:
  - call:
      surface: web
      module: energy
      verb: offerShown
    assert:
      - expr: '.data.offered == true'
        check: Home Assistant offers to work out the energy from the power
```
