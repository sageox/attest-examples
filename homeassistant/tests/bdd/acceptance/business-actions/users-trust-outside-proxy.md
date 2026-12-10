---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona}'s Home Assistant is reached from outside the home through a reverse proxy it trusts"
---

# Business Action: A reverse proxy in front of Home Assistant, trusted

The suite's reverse proxy (ha/compose.yaml `outside-proxy`) is the way in from outside: it names a public address as the client. Jordan adds its address to Settings > System > Network > Reverse proxy, with X-Forwarded-For trusted, saves (Home Assistant restarts) and keeps the new settings. Global: the scenario stops trusting it before it ends.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: users-trust-outside-proxy
operations:
  - call:
      surface: web
      module: users
      verb: trustOutsideProxy
    assert:
      - expr: '.data.restarted == true'
        check: saving the web server settings restarted Home Assistant and it came back
      - expr: '.data.kept == true'
        check: Home Assistant kept the new web server settings when asked
      - expr: '.data.trusted == true'
        check: the reverse proxy is trusted, X-Forwarded-For included
```
