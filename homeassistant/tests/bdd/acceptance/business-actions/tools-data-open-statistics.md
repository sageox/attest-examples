---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Statistics in Tools"
---

# Business Action: Open Statistics in Tools

Settings > Tools > Statistics: every long-term statistic, with any issue it
has.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-data-open-statistics
operations:
  - call:
      surface: web
      module: tools-data
      verb: openStatistics
    assert:
      - expr: '.data.opened == true'
        check: the Statistics list is open
```
