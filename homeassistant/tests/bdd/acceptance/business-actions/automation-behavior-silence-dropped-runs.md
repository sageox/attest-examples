---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} tells the automation \"{automation}\" to drop extra runs silently"
---

# Business Action: Silence the warning for dropped runs

The docs' steps: Menu > **Edit in YAML**, add `max_exceeded: silent`, Save. The Change mode dialog has no such option.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-silence-dropped-runs
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: silenceDroppedRuns
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
      - expr: '.data.stillQueued == true'
        check: the automation is still queued
```
