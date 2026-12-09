---
doc-audience: human
status: validated
aliases:
  verification:
    - "the Overview's \"{summary}\" summary should say \"{expected}\""
---

# Verification: An Overview summary says what it should

Reads the line under a summary on the Overview, for example "1 low battery"
under Maintenance.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-summary-says
operations:
  - call:
      surface: web
      module: dashboards
      verb: summarySays
    body:
      summary: $SUMMARY
      expected: $EXPECTED
    assert:
      - expr: '.data.matches == true'
        check: the summary on the Overview tells the owner what needs attention
```
