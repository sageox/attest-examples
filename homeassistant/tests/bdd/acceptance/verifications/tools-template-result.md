---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the template result \"{result}\""
    - "{persona} should see the template result change to \"{result}\" without doing anything"
---

# Verification: The template result

Watches the result pane, without touching anything, until it shows that result (up to 15 s): the result follows the entity live.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-template-result
operations:
  - call:
      surface: web
      module: tools
      verb: templateResult
    body:
      result: $RESULT
    assert:
      - expr: '.data.matches == true'
        check: the template result shows the expected value
```
