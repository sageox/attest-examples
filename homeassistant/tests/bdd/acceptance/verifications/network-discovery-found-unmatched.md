---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the device \"{device}\" listed as found, with no integration matched"
---

# Verification: Found, but no integration matched

The open browser lists the device, and Settings > Devices & services has no "Discovered" card for it: no integration recognized it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: network-discovery-found-unmatched
operations:
  - call:
      surface: web
      module: network-discovery
      verb: foundButUnmatched
    body:
      device: $DEVICE
    assert:
      - expr: '.data.found == true'
        check: the device is among what Home Assistant found
      - expr: '.data.unmatched == true'
        check: no integration offers to set the device up
```
