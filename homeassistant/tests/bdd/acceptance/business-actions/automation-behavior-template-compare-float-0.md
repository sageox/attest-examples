---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} writes a template that checks whether the \"{entity}\" is above 20 after converting it with a fallback of 0"
---

# Business Action: Compare a state to a number with a fallback

Tools > Template: `{{ states('<entity>') | float(0) > 20 }}`.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-template-compare-float-0
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: writeTemplate
    body:
      kind: "compare-float-0"
      entity: $ENTITY
    assert:
      - expr: '.data.written == true'
        check: the template is in the editor
```
