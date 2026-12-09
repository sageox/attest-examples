---
doc-audience: human
status: draft
aliases:
  verification:
    - "the device \"{device}\" should be missing from Home Assistant"
---

# Verification: A device is not running

Home Assistant (its REST state, read-only) has no entity by that name: its
integration did not load.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-device-missing
operations:
  - call:
      surface: web
      module: config-access
      verb: helperInHomeAssistant
    body:
      helper: $DEVICE
      expect: absent
    assert:
      - expr: '.data.absent == true'
        check: "the device's integration is not running"
```
