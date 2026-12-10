---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be told Assist does not understand that sentence"
---

# Verification: Assist does not understand

The parse result says no intent matched.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-assist-does-not-understand
operations:
  - call:
      surface: web
      module: tools
      verb: assistResult
    assert:
      - expr: '.data.matched == false'
        check: Assist matched nothing
      - expr: '.data.noMatchShown == true'
        check: Tools says no intent matched
```
