---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} says the wake word to the voice device and asks it to turn on the \"{light}\""
---

# Business Action: Say the wake word and a command to the voice device

On the mock-hardware page: "Okay Nabu", a pause, then "turn on the <light>", spoken
into the voice device's microphone.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-assistants-speak-to-voice-device
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: speakToVoiceDevice
    body:
      light: $LIGHT
    assert:
      - expr: '.data.heard == true'
        check: the voice device heard it while Home Assistant was listening
```
