---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see snow falling on the screen"
---

# Verification: Snow falls

Winter mode draws falling snowflakes over every page, right away, on the page the owner is already on: no reload and no restart.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-snow-is-falling
operations:
  - call:
      surface: web
      module: settings
      verb: snowOnScreen
    body:
      expect: falling
    assert:
      - expr: '.data.snowing == true'
        check: Winter mode took effect on screen without a restart
```
