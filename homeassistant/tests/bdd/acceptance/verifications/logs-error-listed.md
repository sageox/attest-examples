---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the error \"{text}\" in the logs"
---

# Verification: The error is in the logs

The logs list the entry this scenario logged.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logs-error-listed
operations:
  - call:
      surface: web
      module: logs
      verb: entryListed
    body:
      text: $TEXT
    assert:
      - expr: '.data.listed == true'
        check: the logged error is listed
```
