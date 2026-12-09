---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has turned on two-factor authentication"
  primary:
    - "{persona} turns on two-factor authentication with an authenticator app"
---

# Business Action: Turn on two-factor authentication

Profile > Security > Authenticator app > Enable: Home Assistant shows a code
for manual setup, and the step confirms it with the six digits an
authenticator app would show for it (RFC 6238, computed in the driver).

```yaml runspec=fast
version: 2
source:
  kind: action
  id: login-turn-on-two-factor
operations:
  - call:
      surface: web
      module: login
      verb: turnOnTwoFactor
    assert:
      - expr: '.data.enabled == true'
        check: Home Assistant confirmed two-factor setup
```

```yaml runspec=primary
version: 2
source:
  kind: action
  id: login-turn-on-two-factor
operations:
  - call:
      surface: web
      module: login
      verb: turnOnTwoFactor
    assert:
      - expr: '.data.enabled == true'
        check: Home Assistant confirmed two-factor setup
```
