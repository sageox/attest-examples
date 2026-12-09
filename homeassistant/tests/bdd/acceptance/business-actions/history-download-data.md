---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} downloads the history data"
---

# Business Action: Download the history on screen

History's menu > Download data, then waits for the browser to start the download.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: history-download-data
operations:
  - call:
      surface: web
      module: history
      verb: download
    assert:
      - expr: '.data.started == true'
        check: History started a download
```
