---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has switched off the \"{light}\" before talking to the voice device"
---

# Business Action: A light is off before the voice device hears anything

The light's tile on the Lights dashboard, pressed only if it is on.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: voice-assistants-light-off-before-speaking
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: lightOffBeforeSpeaking
    body:
      light: $LIGHT
    assert:
      - expr: '.data.off == true'
        check: the light is off before anyone speaks
```
