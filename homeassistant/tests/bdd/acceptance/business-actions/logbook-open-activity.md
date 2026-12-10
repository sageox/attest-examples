---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Activity"
---

# Business Action: Open Activity

Opens Activity (the logbook) and waits for its list.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logbook-open-activity
operations:
  - call:
      surface: web
      module: logbook
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: Activity opened
```
