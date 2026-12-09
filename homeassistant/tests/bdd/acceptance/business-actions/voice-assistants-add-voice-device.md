---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the voice device and chooses a wake word for it"
---

# Business Action: Add the voice device and choose its wake word

Adds the device by its address (Wyoming Protocol), then gives it an assistant of its
own that listens for "Okay Nabu" and understands speech with Whisper.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-assistants-add-voice-device
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: addVoiceDevice
    assert:
      - expr: '.data.added == true'
        check: Home Assistant added the voice device
      - expr: '.data.assistantChosen == true'
        check: the voice device uses the assistant with the chosen wake word
```
