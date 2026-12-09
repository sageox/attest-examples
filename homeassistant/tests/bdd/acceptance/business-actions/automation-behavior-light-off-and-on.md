---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns the \"{light}\" off and back on with real commands"
---

# Business Action: Turn a light off and on again for real

Tools > Actions: **Light: Turn off**, then **Light: Turn on**, each waited for. A real command makes the device report its state, unlike Set state.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-light-off-and-on
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: lightOffAndOn
    body:
      light: $LIGHT
    assert:
      - expr: '.data.done == true'
        check: the light went off and came back on
```
