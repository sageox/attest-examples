---
doc-audience: human
status: validated
aliases:
  verification:
    - "the trusted proxy \"{proxy}\" should still be listed after the reload"
---

# Verification: The trusted proxy is kept

"HTTP server" > "Reverse proxy" on the page as it is showing: the proxy is listed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: network-proxy-still-listed
operations:
  - call:
      surface: web
      module: network
      verb: proxyListed
    body:
      proxy: $PROXY
    assert:
      - expr: '.data.listed == true'
        check: the trusted proxy is still listed
```
