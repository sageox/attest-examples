---
doc-audience: human
status: validated
aliases:
  verification:
    - "the automation \"{automation}\" should have run"
---

# Verification: The automation ran

The automation ran. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-automation-ran
operations:
  - call:
      surface: web
      module: voice-presence
      verb: automationRan
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.ran == true'
        check: the automation fired
```
