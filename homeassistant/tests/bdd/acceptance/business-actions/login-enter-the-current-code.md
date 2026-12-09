---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} enters the current one-time code from their authenticator app"
---

# Business Action: Enter the current one-time code

The six digits an authenticator app shows right now for the secret set up earlier, then Log in.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: login-enter-the-current-code
operations:
  - call:
      surface: web
      module: login
      verb: enterCode
    body:
      code: "current"
    assert:
      - expr: '.data.outcome == "signed-in"'
        check: Home Assistant accepted the code and opened
```
