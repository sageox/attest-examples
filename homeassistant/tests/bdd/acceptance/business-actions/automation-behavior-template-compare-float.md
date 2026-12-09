---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} writes a template that checks whether the \"{entity}\" is above 20 after converting it without a fallback"
---

# Business Action: Compare a state to a number without a fallback

Tools > Template: `{{ states('<entity>') | float > 20 }}`.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-template-compare-float
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: writeTemplate
    body:
      kind: "compare-float"
      entity: $ENTITY
    assert:
      - expr: '.data.written == true'
        check: the template is in the editor
```
