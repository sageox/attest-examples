---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Calendar"
---

# Business Action: Open Calendar

Opens Calendar and waits for the month to draw.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: calendar-open
operations:
  - call:
      surface: web
      module: calendar
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: Calendar opened
```
