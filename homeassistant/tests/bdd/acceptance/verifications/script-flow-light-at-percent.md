---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{light}\" at {percent} percent"
---

# Verification: A light is at a brightness

Home Assistant reports the light on at the brightness, within one percent.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: script-flow-light-at-percent
operations:
  - call:
      surface: web
      module: script-flow
      verb: lightIsAt
    body:
      light: $LIGHT
      percent: $PERCENT
    assert:
      - expr: '.data.matches == true'
        check: "the light is not at that brightness"
```
