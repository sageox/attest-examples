---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has an automation named \"{automation}\" that saves the \"{light}\" as a temporary scene \"{scene}\", dims it, waits for the \"{switch}\" to be on and then activates the scene"
---

# Business Action: Save an automation that snapshots, dims and restores

Saves a YAML automation: Create scene from a snapshot, dim to 20 percent, wait for the switch (the movie ends), Activate scene.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-have-snapshot-automation
operations:
  - call:
      surface: web
      module: script-flow
      verb: saveSnapshotAutomation
    body:
      automation: $AUTOMATION
      light: $LIGHT
      scene: $SCENE
      switch: $SWITCH
    assert:
      - expr: '.data.saved == true'
        check: "the automation was not saved"
```
