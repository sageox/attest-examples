---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} writes a template that checks whether the \"{entity}\" is above 20 without converting it"
---

# Business Action: Compare a state to a number as it is

Tools > Template: `{{ states('<entity>') > 20 }}`, the mistake the docs explain: a state is text.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-template-compare-text
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: writeTemplate
    body:
      kind: "compare-text"
      entity: $ENTITY
    assert:
      - expr: '.data.written == true'
        check: the template is in the editor
```
