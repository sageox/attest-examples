---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Climate"
---

# Business Action: Open Climate

Opens the Climate dashboard and waits for its tiles.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: climate-open
operations:
  - call:
      surface: web
      module: climate
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: Climate opened
```
