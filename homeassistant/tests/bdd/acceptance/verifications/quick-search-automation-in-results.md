---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the automation \"{automation_name}\" in the results"
---

# Verification: The automation is in the results

The results list the automation this scenario saved, by its exact (per-run tagged) name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: quick-search-automation-in-results
operations:
  - call:
      surface: web
      module: quick-search
      verb: automationInResults
    assert:
      - expr: '.data.listed == true'
        check: the automation is among the results
```
