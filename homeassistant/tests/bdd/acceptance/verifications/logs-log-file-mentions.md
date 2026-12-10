---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should have a log file that mentions \"{text}\""
---

# Verification: The downloaded log mentions it

Opens the browser's Downloads folder: the newest Home Assistant log file there contains the error this scenario logged.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logs-log-file-mentions
operations:
  - call:
      surface: web
      module: logs
      verb: logFileMentions
    body:
      text: $TEXT
    assert:
      - expr: '.data.downloaded == true'
        check: a Home Assistant log file was downloaded
      - expr: '.data.mentions == true'
        check: the downloaded log contains the error
```
