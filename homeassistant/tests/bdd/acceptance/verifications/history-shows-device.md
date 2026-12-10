---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the history of the \"{device}\""
---

# Verification: History shows the device

On History, the chart draws a row for the device with its states in it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: history-shows-device
operations:
  - call:
      surface: web
      module: history
      verb: showsDevice
    body:
      device: $DEVICE
    assert:
      - expr: '.data.onHistory == true'
        check: History is the page on screen
      - expr: '.data.drawn == true'
        check: History draws the device's states
```
