---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the trusted proxy \"{proxy}\" to the web server settings and saves"
---

# Business Action: Trust a reverse proxy

Settings > System > Network, "HTTP server" > "Reverse proxy": "Trust X-Forwarded-For" on (Home Assistant only accepts a trusted proxy with it), the proxy's address added, then Save and "Save and restart". Passes once Home Assistant went down and came back.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: network-add-trusted-proxy
operations:
  - call:
      surface: web
      module: network
      verb: addTrustedProxy
    body:
      proxy: $PROXY
    assert:
      - expr: '.data.wentAway == true'
        check: saving restarted Home Assistant
      - expr: '.data.cameBack == true'
        check: Home Assistant came back with the new web server settings
```
