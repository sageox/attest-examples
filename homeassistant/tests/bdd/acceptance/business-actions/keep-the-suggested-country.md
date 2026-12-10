---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} keeps the suggested country"
---

# Business Action: Keep the suggested country

Accepts the country Home Assistant pre-selects (it sets units and formats).
Fails if none was suggested, because then the owner would have to choose.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: keep-the-suggested-country
operations:
  - call:
      surface: web
      module: onboarding
      verb: confirmCountry
    assert:
      - expr: '.data.countryChosen == true'
        check: Home Assistant suggested a country to keep
```
