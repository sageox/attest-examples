---
doc-audience: human
status: validated
aliases:
  verification:
    - "Assist should answer {persona} \"{reply}\""
---

# Verification: Assist answers

The words Assist answered with, exactly.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-assist-answers
operations:
  - call:
      surface: web
      module: settings
      verb: assistAnswered
    body:
      expected: $REPLY
    assert:
      - expr: '.data.matches == true'
        check: Assist confirmed what it did in plain words
```
