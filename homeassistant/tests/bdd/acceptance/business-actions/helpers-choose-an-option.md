---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} chooses \"{option}\" for the helper \"{helper}\""
---

# Business Action: Choose a dropdown option

Opens the dropdown's own dialog, opens its options and picks one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-choose-an-option
operations:
  - call:
      surface: web
      module: helpers
      verb: chooseOption
    body:
      helper: $HELPER
      option: $OPTION
    assert:
      - expr: '.data.chosen == true'
        check: the option was picked
```
