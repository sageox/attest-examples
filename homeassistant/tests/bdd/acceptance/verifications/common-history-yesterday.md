---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the history plotted across all of yesterday"
---

# Verification: History plotted across yesterday

Reads the points the History chart plots inside yesterday. A container
started today has none of its own; on `ready` they come from the statistics
`scripts/ha.sh up` seeds, one per hour.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: common-history-yesterday
operations:
  - call:
      surface: web
      module: fixture
      verb: historyShown
    assert:
      - expr: '.data.plotted == true'
        check: the chart plots readings through yesterday, not an empty day
      - expr: '.data.acrossTheDay == true'
        check: the readings reach from yesterday morning to yesterday night
```
