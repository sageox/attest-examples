---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that nothing starts"
---

# Business Action: Have an automation that nothing starts

No triggers and a one-second delay: an automation that exists only to be edited and saved beside another.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-an-unrelated-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "unrelated"
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
