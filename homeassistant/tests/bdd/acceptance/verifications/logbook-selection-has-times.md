---
doc-audience: human
status: validated
aliases:
  verification:
    - "the text selected for copying should include the time of each \"{device}\" entry"
---

# Verification: The selection carries each row's time

Each of this run's rows about the device shows a time; every one of those times is in the selected text, which is what copying would put on the clipboard.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logbook-selection-has-times
operations:
  - call:
      surface: web
      module: logbook
      verb: selectionHasTimes
    body:
      device: $DEVICE
    assert:
      - expr: '.data.allTimed == true'
        check: every selected row's time would be copied with it
```
