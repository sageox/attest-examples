---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has closed the \"{valve}\" valve before exposing it to Assist"
---

# Business Action: Close a valve before exposing it to Assist

Opens the valve's own dialog and closes it with its switch, unless Home
Assistant already reports it closed, so the scenario starts from a known state
whatever an earlier run left behind.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: voice-assistants-close-a-valve
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: closeValve
    body:
      valve: $VALVE
    assert:
      - expr: '.data.closed == true'
        check: Home Assistant reports the valve closed before the scenario goes on
```
