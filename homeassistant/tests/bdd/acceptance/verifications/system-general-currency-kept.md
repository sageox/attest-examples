---
doc-audience: human
status: validated
aliases:
  verification:
    - "the currency \"{currency}\" should still be set after the restart"
---

# Verification: The currency is kept

Opens Settings > System > General afresh: the currency field holds the chosen currency.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-general-currency-kept
operations:
  - call:
      surface: web
      module: system-general
      verb: shown
    assert:
      - expr: '.data.loaded == true'
        check: the General page drew its settings
      - expr: '.data.currency == $CURRENCY'
        check: the home keeps its new currency
```
