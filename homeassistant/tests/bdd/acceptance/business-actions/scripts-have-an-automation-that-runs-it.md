---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that runs the script \"{script}\""
---

# Business Action: Have an automation that runs the script

Sets up a saved automation whose one action runs the script, written in YAML.
It has no trigger: a later step starts it from its own menu ("opens the
automation", "runs the automation"). A trigger on a shared demo device would
fire whenever any other scenario used that device, long after this one ended.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: scripts-have-an-automation-that-runs-it
operations:
  - call:
      surface: web
      module: scripts
      verb: haveAutomationRunning
    body:
      automation: $AUTOMATION
      script: $SCRIPT
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation that runs the script
```
