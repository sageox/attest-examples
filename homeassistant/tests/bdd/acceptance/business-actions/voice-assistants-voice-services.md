---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has set up the wake word and speech-to-text services for voice devices"
---

# Business Action: The home has wake word and speech-to-text services

openWakeWord and Whisper, the local voice services beside Home Assistant, each added
as a Wyoming service unless this instance has it already.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: voice-assistants-voice-services
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: voiceServices
    assert:
      - expr: '.data.wakeWord == true'
        check: a wake word engine is set up
      - expr: '.data.speechToText == true'
        check: a speech-to-text engine is set up
```
