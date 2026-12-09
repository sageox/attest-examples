---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} types a template that reports the state of the fan \"{fan}\""
---

# Business Action: Type a template

Tools > Template: replaces the example with one line that reports the fan's state.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-type-a-template
operations:
  - call:
      surface: web
      module: tools
      verb: typeTemplate
    body:
      entity: $FAN
    assert:
      - expr: '.data.typed == true'
        check: the template is in the editor
```
