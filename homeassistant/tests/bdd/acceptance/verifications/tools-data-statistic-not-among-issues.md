---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see \"{sensor}\" among the statistics with issues"
---

# Verification: A statistic no longer among the ones with issues

A fresh load of Tools > Statistics no longer lists it with an issue: its
statistics are gone, or listed with none.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-data-statistic-not-among-issues
operations:
  - call:
      surface: web
      module: tools-data
      verb: statisticFixed
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.noIssue == true'
        check: the fixed statistic no longer shows an issue
```
