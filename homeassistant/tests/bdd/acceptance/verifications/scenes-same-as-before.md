---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the scene \"{scene}\" with the \"{light}\" at {percent}% brightness and the \"{other}\" off exactly as before"
---

# Verification: The scene looks exactly as before

Reads Review Mode's rows (each light with the state and brightness its badge draws from the scene) and compares them with what it showed right after the scene was saved.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scenes-same-as-before
operations:
  - call:
      surface: web
      module: scenes
      verb: sameAsBefore
    body:
      light: $LIGHT
      percent: $PERCENT
      other: $OTHER
    assert:
      - expr: '.data.same == true'
        check: the scene's lights and what it holds are unchanged
      - expr: '.data.firstHeld == true'
        check: the first light is still held on at that brightness
      - expr: '.data.secondOff == true'
        check: the second light is still held off
```
