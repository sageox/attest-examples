---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} stops trusting the reverse proxy in front of Home Assistant"
---

# Business Action: Stop trusting the reverse proxy

Settings > System > Network > Reverse proxy: the proxy's address removed and X-Forwarded-For no longer trusted, saved (Home Assistant restarts) and kept. The web server settings are back to how the fixture starts.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: users-untrust-outside-proxy
operations:
  - call:
      surface: web
      module: users
      verb: untrustOutsideProxy
    assert:
      - expr: '.data.restarted == true'
        check: saving the web server settings restarted Home Assistant and it came back
      - expr: '.data.kept == true'
        check: Home Assistant kept the restored web server settings when asked
      - expr: '.data.untrusted == true'
        check: the reverse proxy is no longer trusted
```
