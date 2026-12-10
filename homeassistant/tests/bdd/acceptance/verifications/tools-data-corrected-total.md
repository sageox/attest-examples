---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the corrected total for \"{statistic}\""
---

# Verification: The corrected total

Adjust sum, opened again, shows the corrected change for that hour.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-data-corrected-total
operations:
  - call:
      surface: web
      module: tools-data
      verb: correctedTotal
    body:
      statistic: $STATISTIC
    assert:
      - expr: '.data.corrected == true'
        check: the total shows the correction
```
