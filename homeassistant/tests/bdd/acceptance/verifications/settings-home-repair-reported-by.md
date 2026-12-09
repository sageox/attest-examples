---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the repair was reported by \"{integration}\""
---

# Verification: The repair names who raised it

The open repair's subtitle reads "Reported by <integration>".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-home-repair-reported-by
operations:
  - call:
      surface: web
      module: settings-home
      verb: repairReportedBy
    body:
      integration: $INTEGRATION
    assert:
      - expr: '.data.shown == true'
        check: the repair says which integration reported it
```
