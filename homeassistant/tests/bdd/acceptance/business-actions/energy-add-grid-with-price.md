---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the grid consumption \"{name}\" from \"{meter}\" with a fixed price of \"{price}\" per kilowatt-hour"
---

# Business Action: Add a grid connection with a fixed price

Settings > Dashboards > Energy > Add grid connection: the meter of energy imported, the display name, "Use a static price" and the price.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-add-grid-with-price
operations:
  - call:
      surface: web
      module: energy
      verb: addGrid
    body:
      meter: $METER
      name: $NAME
      price: $PRICE
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the grid connection
```
