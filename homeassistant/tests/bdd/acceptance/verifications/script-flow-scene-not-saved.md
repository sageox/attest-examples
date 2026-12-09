---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the temporary scene \"{scene}\" is listed but cannot be opened for editing"
---

# Verification: The temporary scene is not a saved scene

The Scenes page has a row for the scene the automation created; opening it does not lead to the scene editor, because nothing was saved.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: script-flow-scene-not-saved
operations:
  - call:
      surface: web
      module: script-flow
      verb: sceneRowCannotBeEdited
    body:
      scene: $SCENE
    assert:
      - expr: '.data.listed == true'
        check: "the Scenes page has no row for the scene"
      - expr: '.data.opensEditor == false'
        check: "the temporary scene opens the editor as if it were saved"
```
