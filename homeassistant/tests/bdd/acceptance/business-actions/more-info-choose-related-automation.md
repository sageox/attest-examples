---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} chooses the related automation \"{automation_name}\""
---

# Business Action: Go to a related automation

Presses the automation's row in the Related view.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-choose-related-automation
operations:
  - call:
      surface: web
      module: more-info
      verb: chooseRelated
    body:
      kind: automation
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.chosen == true'
        check: the automation was chosen
```
