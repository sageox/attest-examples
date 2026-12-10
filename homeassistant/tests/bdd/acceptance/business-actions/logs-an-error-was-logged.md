---
doc-audience: human
status: validated
aliases:
  fast:
    - "Home Assistant has logged an error mentioning \"{text}\""
---

# Business Action: Home Assistant logged an error

Logged the way an integration logs one (`system_log.write`, here from Tools >
Actions): a first line naming the problem with a per-run tag, then the detail
a one-line list cuts off.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: logs-an-error-was-logged
operations:
  - call:
      surface: web
      module: logs
      verb: logError
    body:
      text: $TEXT
    assert:
      - expr: '.data.logged == true'
        check: Home Assistant accepted the log entry
```
