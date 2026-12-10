---
doc-audience: human
status: validated
aliases:
  verification:
    - "the preview feature \"{feature}\" should be working without a restart"
---

# Verification: The preview feature works without a restart

What the feature visibly does is on screen (Winter mode: falling snowflakes),
on the same loaded page and with Home Assistant still running: nothing had to
restart or reload.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: labs-feature-working
operations:
  - call:
      surface: web
      module: labs
      verb: working
    body:
      feature: $FEATURE
    assert:
      - expr: '.data.showing == true'
        check: the preview feature is visibly at work
      - expr: '.data.withoutReload == true'
        check: it started working without the page reloading
      - expr: '.data.running == true'
        check: Home Assistant kept running
```
