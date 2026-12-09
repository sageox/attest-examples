---
doc-audience: human
status: validated
aliases:
  verification:
    - "the template result should be \"{result}\""
---

# Verification: The template's result

Tools > Template shows exactly this result, and no error.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-template-result
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: templateOutcome
    body:
      expect: $RESULT
      kind: "result"
    assert:
      - expr: '.data.matches == true'
        check: the template shows that result without an error
```
