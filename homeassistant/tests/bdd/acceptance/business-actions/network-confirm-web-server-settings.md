---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} confirms the new web server settings"
---

# Business Action: Keep the new web server settings

After a restart with new HTTP server settings, Home Assistant asks "Confirm new HTTP server configuration" and would revert them by itself after a few minutes. Presses Confirm.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: network-confirm-web-server-settings
operations:
  - call:
      surface: web
      module: network
      verb: confirmHttp
    assert:
      - expr: '.data.asked == true'
        check: Home Assistant asked whether to keep the new settings
      - expr: '.data.confirmed == true'
        check: the new settings were kept
```
