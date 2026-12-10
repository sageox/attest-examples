---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a speaker named \"{speaker}\""
---

# Business Action: A speaker by that name

Checks the home has exactly one device (a media player) by that name.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: media-browser-have-speaker
operations:
  - call:
      surface: web
      module: more-info
      verb: knowsDevice
    body:
      device: $SPEAKER
    assert:
      - expr: '.data.found == true'
        check: the home has the speaker
```
