---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} writes the battery tutorial's template that lists low batteries"
---

# Business Action: Write the battery tutorial's template

Tools > Template: the list of batteries below 20 % from the docs' battery tutorial, which leaves out `unknown` and `unavailable` sensors with `rejectattr`.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-template-low-batteries
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: writeTemplate
    body:
      kind: "low-batteries"
    assert:
      - expr: '.data.written == true'
        check: the template is in the editor
```
