---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} enters a wrong one-time code"
---

# Business Action: Enter a wrong one-time code

Six digits the authenticator app would not show now or in either neighboring 30-second window, then Log in.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: login-enter-a-wrong-code
operations:
  - call:
      surface: web
      module: login
      verb: enterCode
    body:
      code: "wrong"
    assert:
      - expr: '.data.outcome != "nothing"'
        check: Home Assistant answered the code
```
