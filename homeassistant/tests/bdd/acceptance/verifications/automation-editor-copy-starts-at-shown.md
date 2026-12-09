---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see, after reopening the copy, that it starts at {time}"
---

# Verification: The copy starts at the new time

Reopens the copy: its trigger names the new time.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-editor-copy-starts-at-shown
operations:
  - call:
      surface: web
      module: automations
      verb: startsWith
    body:
      which: "copy"
      expected: $TIME
    assert:
      - expr: '.data.matches == true'
        check: the copy starts at the new time
```
