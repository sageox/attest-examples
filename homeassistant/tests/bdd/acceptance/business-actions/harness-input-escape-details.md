---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} closes the details with Escape"
---

# Business Action: Close the details with Escape

Presses Escape in the details dialog that has the focus.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-escape-details
operations:
  - call:
      surface: web
      module: harness-input
      verb: escapeDetails
    assert:
      - expr: '.data.pressed == true'
        check: the key reached the page
```
