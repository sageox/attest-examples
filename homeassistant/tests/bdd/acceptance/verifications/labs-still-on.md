---
doc-audience: human
status: validated
aliases:
  verification:
    - "the preview feature \"{feature}\" should still be turned on after the restart"
---

# Verification: The preview feature is still on after a restart

After Home Assistant restarted, Labs still shows the feature on, and its
effect is on screen again.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: labs-still-on
operations:
  - call:
      surface: web
      module: labs
      verb: stillOn
    body:
      feature: $FEATURE
    assert:
      - expr: '.data.on == true'
        check: Labs still shows the preview feature on after the restart
      - expr: '.data.showing == true'
        check: the preview feature is visibly at work after the restart
```
