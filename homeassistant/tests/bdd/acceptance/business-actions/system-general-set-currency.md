---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the currency to \"{currency}\""
---

# Business Action: Change the currency

The currency list in the regional settings, picked by its ISO code (e.g. "NZD"), then Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: system-general-set-currency
operations:
  - call:
      surface: web
      module: system-general
      verb: setCurrency
    body:
      currency: $CURRENCY
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the new currency
```
