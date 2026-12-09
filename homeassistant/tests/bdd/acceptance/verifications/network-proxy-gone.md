---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the trusted proxy \"{proxy}\" in the web server settings after the reload"
---

# Verification: The trusted proxy is gone

"HTTP server" > "Reverse proxy" on the page as it is showing: the proxy is no longer listed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: network-proxy-gone
operations:
  - call:
      surface: web
      module: network
      verb: proxyListed
    body:
      proxy: $PROXY
    assert:
      - expr: '.data.listed == false'
        check: the trusted proxy is no longer listed
```
