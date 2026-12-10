---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes the script turn on the \"{light}\" at the brightness it was given"
---

# Business Action: Turn on a light at the brightness the script was given

Adds a step to the script being written in YAML: turn the light on at the input's value as its brightness in percent.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-turn-on-at-input
operations:
  - call:
      surface: web
      module: scripts
      verb: turnOnAtInput
    body:
      light: $LIGHT
    assert:
      - expr: '.data.added == true'
        check: the script turns the light on at the input brightness
```
