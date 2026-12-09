---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} unplugs the reading \"{reading}\""
---

# Business Action: unplug reading

The reading's sensor becomes unavailable, as a smart plug does when it drops off the network.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-unplug-reading
operations:
  - call:
      surface: web
      module: helper-math
      verb: setReadingOnline
    body:
      reading: $READING
      online: "false"
    assert:
      - expr: '.data.moved == true'
        check: "the reading did not go unavailable"
```
