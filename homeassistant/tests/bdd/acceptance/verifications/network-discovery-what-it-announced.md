---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see what the device \"{device}\" announced, so Jordan can tell which integration to ask for"
---

# Verification: What the device announced

Back in the method's browser, the device's row shows every detail it announced (for DHCP its hostname, MAC address and IP address).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: network-discovery-what-it-announced
operations:
  - call:
      surface: web
      module: network-discovery
      verb: whatItAnnounced
    body:
      device: $DEVICE
    assert:
      - expr: '.data.shown == true'
        check: every detail the device announced is shown
```
