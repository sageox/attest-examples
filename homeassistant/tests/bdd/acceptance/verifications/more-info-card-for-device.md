---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see a card for the \"{device}\" on the dashboard \"{title}\""
---

# Verification: A card for the device on the dashboard

Opens the dashboard afresh: it draws a tile for the device.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: more-info-card-for-device
operations:
  - call:
      surface: web
      module: more-info
      verb: cardForDevice
    body:
      device: $DEVICE
      title: $TITLE
    assert:
      - expr: '.data.shown == true'
        check: the device is on the dashboard it was added to
```
