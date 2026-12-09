---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should land on the Network settings page"
---

# Verification: On the Network settings page

Settings > System > Network is drawn at its own address.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-home-on-network-page
operations:
  - call:
      surface: web
      module: settings-home
      verb: pageShown
    body:
      page: Network
      path: /config/network
      landmark: ha-config-section-network
    assert:
      - expr: '.data.shown == true'
        check: the Network settings page is showing
```
