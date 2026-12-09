---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the details of the weather card \"{card}\""
---

# Business Action: Open the weather details

Taps the weather card; its details open.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-open-weather-details
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: openWeatherDetails
    body:
      card: $CARD
    assert:
      - expr: '.data.opened == true'
        check: the weather details opened
```
