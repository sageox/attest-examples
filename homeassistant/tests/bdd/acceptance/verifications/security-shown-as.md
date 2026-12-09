---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{device}\" shown as {state}"
---

# Verification: What the Security dashboard says about a device

Reads the device's tile on the Security dashboard ("Locked", "Unlocked",
"Closed", "Open"), opening the dashboard first when another page is on
screen. Waits up to 10 s for the tile to catch up with Home Assistant.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: security-shown-as
operations:
  - call:
      surface: web
      module: security
      verb: shownAs
    body:
      device: $DEVICE
      state: $STATE
    assert:
      - expr: '.data.matches == true'
        check: the Security dashboard shows the device in that state
```
