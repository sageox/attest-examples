---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the trusted proxy \"{proxy}\" and saves"
---

# Business Action: Stop trusting the reverse proxy

"Reverse proxy": the proxy's row removed and "Trust X-Forwarded-For" off again (nothing is behind a proxy any more), then Save and "Save and restart".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: network-remove-trusted-proxy
operations:
  - call:
      surface: web
      module: network
      verb: removeTrustedProxy
    body:
      proxy: $PROXY
    assert:
      - expr: '.data.wentAway == true'
        check: saving restarted Home Assistant
      - expr: '.data.cameBack == true'
        check: Home Assistant came back with the new web server settings
```
