---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} runs the actions of the automation \"{automation}\" from its editor"
---

# Business Action: Run an automation's actions from its editor

The editor's Menu > **Run actions**: the actions run without a trigger and without checking conditions. Done once the run shows in its traces.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-run-actions
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: runActions
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.ran == true'
        check: a new run of the automation shows in its traces
```
