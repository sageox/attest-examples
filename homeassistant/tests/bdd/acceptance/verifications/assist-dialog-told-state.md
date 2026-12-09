---
doc-audience: human
status: validated
aliases:
  verification:
    - "Assist should tell {persona} the \"{device}\" is {state}"
---

# Verification: Assist's answer about a device

Assist answers "is the X on?" with "Yes", or "No, off". The answer must say
the expected state, and Home Assistant must report the device in that same
state, or Assist told a stale story.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: assist-dialog-told-state
operations:
  - call:
      surface: web
      module: assist-dialog
      verb: toldState
    body:
      device: $DEVICE
      state: $STATE
    assert:
      - expr: '.data.refused == false'
        check: Assist answered the question rather than refusing it
      - expr: '.data.says == true'
        check: Assist said the device is in the expected state
      - expr: '.data.haAgrees == true'
        check: Home Assistant itself reports the device in that state
```
