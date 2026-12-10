---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} duplicates the scene \"{scene}\" and names the copy \"{copy}\""
---

# Business Action: Duplicate a scene

Editor menu > Duplicate opens the copy as a new scene; Save asks for its name.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scenes-duplicate
operations:
  - call:
      surface: web
      module: scenes
      verb: duplicate
    body:
      scene: $SCENE
      copy: $COPY
    assert:
      - expr: '.data.copying == true'
        check: Home Assistant opened a copy
      - expr: '.data.saved == true'
        check: Home Assistant saved the copy under its name
```
