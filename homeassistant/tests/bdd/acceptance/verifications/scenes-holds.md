---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the scene \"{scene}\" holds the \"{light}\" at {percent}% brightness and the \"{other}\" off"
---

# Verification: The scene holds the lights as they were

Opens the saved scene and reads what it holds from its YAML, the one place the editor shows brightness as a number.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scenes-holds
operations:
  - call:
      surface: web
      module: scenes
      verb: holds
    body:
      scene: $SCENE
      light: $LIGHT
      percent: $PERCENT
      other: $OTHER
    assert:
      - expr: '.data.firstHeld == true'
        check: the scene holds the first light on at that brightness
      - expr: '.data.secondOff == true'
        check: the scene holds the second light off
```
