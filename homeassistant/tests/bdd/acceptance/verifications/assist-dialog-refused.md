---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be told Assist could not do that"
---

# Verification: Assist says it could not do that

Assist's last answer is the error kind of answer (red bubble), with words in
it, such as "Sorry, I am not aware of any device called ...".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: assist-dialog-refused
operations:
  - call:
      surface: web
      module: assist-dialog
      verb: refused
    assert:
      - expr: '.data.answered == true'
        check: Assist answered at all
      - expr: '.data.refused == true'
        check: Assist told them it could not do it
```
