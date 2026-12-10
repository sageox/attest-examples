---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be able to sign in on the port \"{port}\" without being told the sign-in request is invalid"
    - "{persona} should be able to sign in on the port \"{port}\" again"
---

# Verification: Sign in on the port

Opens Home Assistant at the same host on that port, retrying while it restarts, and signs in as the owner: the dashboard opens and no "invalid" message shows. Later steps use this address.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: network-sign-in-on-port
operations:
  - call:
      surface: web
      module: network
      verb: signInOnPort
    body:
      port: $PORT
    assert:
      - expr: '.data.reachable == true'
        check: Home Assistant answers on the port
      - expr: '.data.signedIn == true'
        check: the owner reached the dashboard
      - expr: '.data.invalidRequest == false'
        check: no "invalid request" message showed
```
