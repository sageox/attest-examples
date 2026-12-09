---
doc-audience: human
status: validated
aliases:
  verification:
    - "the average \"{average}\" should have a value straight away, read back from the database"
---

# Verification: average loaded

A number and a full buffer (buffer_usage_ratio 1) right after the restart.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-average-loaded
operations:
  - call:
      surface: web
      module: helper-math
      verb: averageLoaded
    body:
      average: $AVERAGE
    assert:
      - expr: '.data.loaded == true'
        check: "the average is empty or unknown right after the restart instead of loaded from the database"
```
