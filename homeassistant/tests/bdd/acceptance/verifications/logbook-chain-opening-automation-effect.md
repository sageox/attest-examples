---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{trigger}\" opening, then the automation \"{automation_name}\", then the \"{device}\" turning on"
---

# Verification: What happened, in order

Reads the chain of causes top to bottom: the window (Open), the automation run, then the device (On).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logbook-chain-opening-automation-effect
operations:
  - call:
      surface: web
      module: logbook
      verb: chain
    body:
      trigger: $TRIGGER
      automation: $AUTOMATION_NAME
      device: $DEVICE
    assert:
      - expr: '.data.inOrder == true'
        check: the window opening, the automation and the device turning on are shown in that order
```
