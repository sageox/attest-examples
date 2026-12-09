---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the grid \"{grid}\", the solar \"{solar}\", the battery \"{battery}\" and the gas \"{gas}\" in the energy settings"
---

# Verification: Every source is set up

On freshly opened energy settings (Electricity, then Gas), each source is listed under its display name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-sources-configured
operations:
  - call:
      surface: web
      module: energy
      verb: configured
    body:
      grid: $GRID
      solar: $SOLAR
      battery: $BATTERY
      gas: $GAS
    assert:
      - expr: '.data.listed == true'
        check: every source is listed under its name
```
