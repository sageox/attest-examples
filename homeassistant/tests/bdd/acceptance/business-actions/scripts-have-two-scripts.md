---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has scripts named \"{first}\" and \"{second}\""
---

# Business Action: Have two scripts

Sets up two saved scripts written in YAML, each turning a light off, named with this run's tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: scripts-have-two-scripts
operations:
  - call:
      surface: web
      module: scripts
      verb: haveTwoScripts
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved both scripts
```
