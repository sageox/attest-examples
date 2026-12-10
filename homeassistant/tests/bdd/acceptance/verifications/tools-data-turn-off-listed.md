---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the turn-off of the fan \"{fan}\" listed with its target, cause and time"
---

# Verification: The turn-off is listed

The newest entry for that fan made by Casey Example (the household member's display name) is the call that switched it off, with the fan as its target, Casey as its cause and the time it happened.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-data-turn-off-listed
operations:
  - call:
      surface: web
      module: tools-data
      verb: turnOffListed
    body:
      fan: $FAN
      person: "Casey Example"
    assert:
      - expr: '.data.listed == true'
        check: Action history lists Casey's call on the fan
      - expr: '.data.turnsOff == true'
        check: the call is the one that switches the fan off
      - expr: '.data.target == true'
        check: the entry names the fan as its target
      - expr: '.data.cause == true'
        check: the entry names Casey as its cause
      - expr: '.data.time == true'
        check: the entry shows when it happened
```
