---
doc-audience: human
status: validated
aliases:
  verification:
    - "the meter \"{meter}\" should offer the tariffs {tariffs}"
---

# Verification: meter tariffs offered

The select's options.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-meter-tariffs-offered
operations:
  - call:
      surface: web
      module: helper-math
      verb: tariffChoices
    body:
      meter: $METER
      tariffs: $TARIFFS
    assert:
      - expr: '.data.matches == true'
        check: "the tariff select does not list exactly the tariffs that were set"
```
