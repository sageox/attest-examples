---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} accepts the offer of an energy sensor"
---

# Business Action: Accept the energy sensor

Confirms Home Assistant's offer: it creates the energy sensor (an Integral helper) and saves the device with it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accept-offer
operations:
  - call:
      surface: web
      module: energy
      verb: acceptOffer
    assert:
      - expr: '.data.accepted == true'
        check: Home Assistant saved the device with its new energy sensor
```
