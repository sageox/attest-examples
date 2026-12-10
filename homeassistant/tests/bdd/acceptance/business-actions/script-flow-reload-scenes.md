---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} reloads the scenes"
---

# Business Action: Reload the scenes

Performs scene.reload from Settings > Tools > Actions, what the Scenes reload in the YAML page does.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-reload-scenes
operations:
  - call:
      surface: web
      module: script-flow
      verb: reloadScenes
    assert:
      - expr: '.data.reloaded == true'
        check: "Home Assistant refused to reload the scenes"
```
