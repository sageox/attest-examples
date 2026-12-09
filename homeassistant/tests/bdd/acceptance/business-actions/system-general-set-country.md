---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the country to \"{country}\""
---

# Business Action: Change the country

The country list in the regional settings, picked by name, then Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: system-general-set-country
operations:
  - call:
      surface: web
      module: system-general
      verb: setCountry
    body:
      country: $COUNTRY
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved a country for the home
```
