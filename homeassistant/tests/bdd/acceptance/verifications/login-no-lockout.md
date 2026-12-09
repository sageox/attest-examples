---
doc-audience: human
status: validated
aliases:
  verification:
    - "Home Assistant should no longer lock anyone out"
---

# Verification: Home Assistant no longer locks anyone out

The HTTP server card's IP banning section shows unlimited login attempts.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: login-no-lockout
operations:
  - call:
      surface: web
      module: login
      verb: noLockout
    assert:
      - expr: '.data.unlimited == true'
        check: Home Assistant allows unlimited login attempts again
```
