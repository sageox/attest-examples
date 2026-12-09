---
doc-audience: human
status: validated
aliases:
  fast:
    - "the \"{light}\" are on at {percent}% brightness"
---

# Business Action: A light is on at an exact brightness

Puts the light on at exactly that brightness through Settings > Tools > Actions (in YAML mode), the way an administrator sets an exact value a slider click cannot hit, then reads it back from Home Assistant.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: scenes-set-a-light
operations:
  - call:
      surface: web
      module: scenes
      verb: setLight
    body:
      light: $LIGHT
      percent: $PERCENT
    assert:
      - expr: '.data.set == true'
        check: the light is on at that brightness before the scenario goes on
```
