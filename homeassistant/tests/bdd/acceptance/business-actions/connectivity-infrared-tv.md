---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an infrared TV named \"{tv}\""
---

# Business Action: An infrared TV is set up

An LG TV driven through the blaster (LG Infrared, TV), renamed. The TV starts
switched off at the set.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: connectivity-infrared-tv
operations:
  - call:
      surface: web
      module: connectivity
      verb: infraredTv
    body:
      tv: $TV
    assert:
      - expr: '.data.named == true'
        check: Home Assistant has the TV under this name
      - expr: '.data.offAtTheSet == true'
        check: the TV starts switched off
```
