---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{sensor}\" among the statistics with issues"
---

# Verification: A statistic among the ones with issues

Searched for by name, its row says "There is no state available for this
entity", under that issue's group.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-data-statistic-with-issue
operations:
  - call:
      surface: web
      module: tools-data
      verb: statisticWithIssue
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.listed == true'
        check: the statistic is listed
      - expr: '.data.noState == true'
        check: its issue is that the entity has no state
      - expr: '.data.inIssueGroup == true'
        check: it is grouped with that issue, apart from the ones without
```
