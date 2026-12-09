---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} downloads the full log"
---

# Business Action: Download the full log

The Download logs button on the logs card.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logs-download-the-full-log
operations:
  - call:
      surface: web
      module: logs
      verb: downloadFullLog
    assert:
      - expr: '.data.started == true'
        check: Home Assistant started the download
```
