---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see, after reopening the original automation, that it still starts at sunset"
---

# Verification: The original still starts at sunset

Reopens the original: changing the copy left it alone.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-editor-original-still-at-sunset
operations:
  - call:
      surface: web
      module: automations
      verb: startsWith
    body:
      which: "original"
      expected: "When the sun sets"
    assert:
      - expr: '.data.matches == true'
        check: the original still starts at sunset; editing the copy must not change it
```
