---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be able to read the app's log"
---

# Verification: Read the app's log

The open app's Log tab shows its log lines.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: apps-read-the-app-log
operations:
  - call:
      surface: web
      module: apps
      verb: readLog
    assert:
      - expr: '.data.readable == true'
        check: the app's log shows its lines
```
