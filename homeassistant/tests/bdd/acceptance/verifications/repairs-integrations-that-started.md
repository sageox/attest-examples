---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the integrations that started"
---

# Verification: The integrations that started

The list names the integrations that set up at startup, the demo among them.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: repairs-integrations-that-started
operations:
  - call:
      surface: web
      module: repairs
      verb: startupTimes
    assert:
      - expr: '.data.includesDemo == true'
        check: the demo integration is among those listed
```
