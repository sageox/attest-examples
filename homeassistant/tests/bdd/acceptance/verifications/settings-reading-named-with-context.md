---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the battery reading shown as the device name followed by its own name, on the device, in its history and in its details"
---

# Verification: The reading is named with its device as context

Reloads each view so names come from Home Assistant. The device page lists the reading under its own short name; its history chart and its details dialog show the new device name followed by that short name. This is the 2026.11 "Name it once, Home Assistant adds the context" promise.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-reading-named-with-context
operations:
  - call:
      surface: web
      module: settings
      verb: readingShownWithContext
    assert:
      - expr: '.data.devicePageLists == true'
        check: on its own device the reading goes by its short name
      - expr: '.data.historyShows == true'
        check: the history chart names the reading by its new device name followed by its own name
      - expr: '.data.moreInfoShows == true'
        check: the reading details show the new device name as its context
```
