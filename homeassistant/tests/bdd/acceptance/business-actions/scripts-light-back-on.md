---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns the \"{light}\" back on at {percent}% brightness"
---

# Business Action: Turn a light back on at a brightness

Puts the light back on at exactly that brightness through Settings > Tools > Actions, then reads it back from Home Assistant, so a later step can see something turn it off again.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-light-back-on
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
        check: the light is back on at that brightness
```
