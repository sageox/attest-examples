---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the snow stop"
---

# Verification: The snow stops

Turning the preview off removes the snowflakes from the page the owner is on, again without a restart.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-snow-stops
operations:
  - call:
      surface: web
      module: settings
      verb: snowOnScreen
    body:
      expect: stopped
    assert:
      - expr: '.data.snowing == false'
        check: turning the preview off undid it without a restart
```
