---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} gives the \"{device}\" the nickname \"{nickname}\" for Assist"
---

# Business Action: Give a device a nickname for Assist

Opens the device's voice settings from the Expose list, adds an alias, types
the nickname, and clicks away, which is when Home Assistant saves an alias.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-assistants-nickname
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: nickname
    body:
      device: $DEVICE
      nickname: $NICKNAME
    assert:
      - expr: '.data.typed == true'
        check: the nickname was entered in the voice settings
```
