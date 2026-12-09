---
doc-audience: human
status: validated
aliases:
  verification:
    - "the template should fail with \"{error}\""
---

# Verification: The template shows an error

Tools > Template shows the error in place of a result.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-template-fails
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: templateOutcome
    body:
      expect: $ERROR
      kind: "error"
    assert:
      - expr: '.data.matches == true'
        check: the template editor shows that error
```
