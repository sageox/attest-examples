---
doc-audience: human
status: draft
aliases:
  verification:
    - "the device \"{device}\" should be back in Home Assistant"
---

# Verification: A device runs again

Home Assistant (its REST state, read-only) has the entity again: its
integration loaded.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-device-back
operations:
  - call:
      surface: web
      module: config-access
      verb: helperInHomeAssistant
    body:
      helper: $DEVICE
      expect: present
    assert:
      - expr: '.data.exists == true'
        check: "the device's integration runs again"
```
