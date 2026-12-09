---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona}'s water meters for the house, the garden and the pool are set up with the garden and the pool downstream of the house"
---

# Business Action: Garden and pool counted inside the house's water

The house meter is the home's water source (an earlier step); the garden and pool meters are added under Individual water devices, so the Energy dashboard counts them inside the house's water and the rest as the house's own use.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: energy-water-devices
operations:
  - call:
      surface: web
      module: energy
      verb: addWaterDevices
    body:
      meters: Garden water meter|Pool water meter
    assert:
      - expr: '.data.allSaved == true'
        check: both water meters are saved as water devices
      - expr: '.data.listed == true'
        check: the water settings list the garden and pool meters
```
