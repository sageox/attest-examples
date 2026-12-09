---
doc-audience: human
status: validated
aliases:
  verification:
    - "Home Assistant should be back to how it was before \"{feature}\", without a restart"
---

# Verification: Home Assistant is back to how it was

Labs shows the feature off, its effect is gone from the screen, and the page
never reloaded: turning it off needed no restart.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: labs-back-to-before
operations:
  - call:
      surface: web
      module: labs
      verb: backToBefore
    body:
      feature: $FEATURE
    assert:
      - expr: '.data.off == true'
        check: Labs shows the preview feature off
      - expr: '.data.effectGone == true'
        check: the preview feature's effect is gone
      - expr: '.data.withoutReload == true'
        check: it went away without the page reloading
```
