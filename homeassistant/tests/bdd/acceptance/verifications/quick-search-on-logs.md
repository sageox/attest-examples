---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should land on the logs"
---

# Verification: Landed on the logs

Settings > System > Logs is open.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: quick-search-on-logs
operations:
  - call:
      surface: web
      module: quick-search
      verb: onLogs
    assert:
      - expr: '.data.onLogs == true'
        check: the logs page opened
```
