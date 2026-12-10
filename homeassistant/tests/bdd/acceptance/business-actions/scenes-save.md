---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves the scene"
---

# Business Action: Save the scene

Presses Save. A new scene asks for its name first (typed with this run's tag) and moves to its own address; a saved one waits until the editor shows no unsaved changes.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scenes-save
operations:
  - call:
      surface: web
      module: scenes
      verb: save
    assert:
      - expr: '.data.hadChanges == true'
        check: the editor registered the change before saving
      - expr: '.data.saved == true'
        check: Home Assistant saved the scene
```
