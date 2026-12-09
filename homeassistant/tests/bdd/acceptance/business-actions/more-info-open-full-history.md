---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the full history from the details"
---

# Business Action: Open the full history from the details

Presses Show more under the history chart in the details: History opens.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-open-full-history
operations:
  - call:
      surface: web
      module: more-info
      verb: openFullHistory
    assert:
      - expr: '.data.opened == true'
        check: History opened
```
