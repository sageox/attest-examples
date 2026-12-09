---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} writes a template that counts the lights that are on"
---

# Business Action: Write a template that counts lights on

Types the state template into the form: every light whose state is on, counted.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-write-a-count-template
operations:
  - call:
      surface: web
      module: helpers
      verb: writeCountTemplate
    assert:
      - expr: '.data.written == true'
        check: the template is in the form
```
