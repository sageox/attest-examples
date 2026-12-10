---
doc-audience: human
status: validated
aliases:
  verification:
    - "the automation \"{automation}\" should not have run for it"
---

# Verification: The automation did not run again

The automation did not run again. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-automation-not-run-again
operations:
  - call:
      surface: web
      module: voice-presence
      verb: automationNotRunAgain
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.unchanged == true'
        check: the sentence ran the automation although it does not match
```
