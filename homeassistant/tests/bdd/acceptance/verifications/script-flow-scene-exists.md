---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the temporary scene \"{scene}\" {expect} in Home Assistant"
---

# Verification: Whether the temporary scene exists

Home Assistant's states hold (or no longer hold) the scene the automation created.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: script-flow-scene-exists
operations:
  - call:
      surface: web
      module: script-flow
      verb: sceneExists
    body:
      scene: $SCENE
      expect: $EXPECT
    assert:
      - expr: '.data.matches == true'
        check: "the scene is not in the state Home Assistant should be in"
```
