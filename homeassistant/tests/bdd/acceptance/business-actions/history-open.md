---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens History"
---

# Business Action: Open History

Opens History and waits for its sources pane.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: history-open
operations:
  - call:
      surface: web
      module: history
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: History opened
```
