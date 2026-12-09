---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona}'s energy settings include a power sensor, a gas flow sensor and a water flow sensor"
---

# Business Action: Power, gas flow and water flow in the energy settings

Settings > Dashboards > Energy: the grid ("Total energy 1") with one power sensor ("Power consumption", 100 W), gas ("Total gas 1") with its flow rate ("Gas flow", 0.4 m³/h), and water from the house meter ("House water meter") with its flow rate ("Water flow", 6 L/min). The sensors are the fixture's (ha/config/ready/configuration.yaml and the demo's).

```yaml runspec=fast
version: 2
source:
  kind: action
  id: energy-live-sensors
operations:
  - call:
      surface: web
      module: energy
      verb: addLiveSensors
    body:
      grid: Total energy 1
      power: Power consumption
      gas: Total gas 1
      gasFlow: Gas flow
      water: House water meter
      waterFlow: Water flow
    assert:
      - expr: '.data.grid == true'
        check: the grid and its power sensor are saved
      - expr: '.data.gas == true'
        check: gas and its flow rate are saved
      - expr: '.data.water == true'
        check: water and its flow rate are saved
```
