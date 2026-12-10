---
doc-audience: human
status: validated
aliases:
  verification:
    - "the home should have no country again"
---

# Verification: No country set

Home Assistant's own configuration has no country for the home, as the fixture starts (that is what raises its "country has not been configured" repair).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-general-no-country
operations:
  - call:
      surface: web
      module: system-general
      verb: countryUnset
    assert:
      - expr: '.data.unset == true'
        check: the home has no country set again
```
