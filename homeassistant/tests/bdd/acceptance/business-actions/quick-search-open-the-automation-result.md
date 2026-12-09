---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the result \"{automation_name}\""
---

# Business Action: Open the automation from the results

Picks the automation in the results.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: quick-search-open-the-automation-result
operations:
  - call:
      surface: web
      module: quick-search
      verb: openAutomationResult
    assert:
      - expr: '.data.opened == true'
        check: the result was picked
```
