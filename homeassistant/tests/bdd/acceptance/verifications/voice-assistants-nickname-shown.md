---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the nickname \"{nickname}\" for the \"{device}\" right away"
---

# Verification: The nickname shows right away

The Expose list shows the nickname beside the device as soon as the voice
settings close, without a reload.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-assistants-nickname-shown
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: nicknameShown
    body:
      device: $DEVICE
      nickname: $NICKNAME
    assert:
      - expr: '.data.shown == true'
        check: the nickname shows beside the device in the Expose list
```
