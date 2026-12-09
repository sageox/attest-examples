---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} exports the activity for that date range"
---

# Business Action: Download the activity on screen

Activity's menu > Download data, then waits for the browser to start the download.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logbook-export
operations:
  - call:
      surface: web
      module: logbook
      verb: export
    assert:
      - expr: '.data.started == true'
        check: Activity started a download
```
