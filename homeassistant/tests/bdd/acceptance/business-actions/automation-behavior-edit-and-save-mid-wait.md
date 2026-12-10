---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} edits and saves the automation \"{automation}\" before \"{trigger}\" has been on for {seconds} seconds"
---

# Business Action: Edit and save an automation during a "for" wait

Opens the automation, changes its description in YAML and saves it, the smallest edit there is. Checks the save landed before the "for" wait on that trigger would have ended.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-edit-and-save-mid-wait
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: editAndSave
    body:
      automation: $AUTOMATION
      trigger: $TRIGGER
      seconds: $SECONDS
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
      - expr: '.data.inTime == true'
        check: the save landed while the wait was still running
```
