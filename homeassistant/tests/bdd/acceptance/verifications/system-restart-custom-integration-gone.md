---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should no longer see the custom integration \"{name}\""
---

# Verification: The custom integration is gone

Settings > Integrations no longer shows it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-restart-custom-integration-gone
operations:
  - call:
      surface: web
      module: system-restart
      verb: brokenGone
    body:
      name: $NAME
    assert:
      - expr: '.data.gone == true'
        check: the deleted custom integration is no longer listed
```
