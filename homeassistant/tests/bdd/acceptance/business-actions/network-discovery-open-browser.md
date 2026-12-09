---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} looks at what Home Assistant found on the network by \"{method}\""
---

# Business Action: Open what a discovery method found

Settings > System > Network, then the method's browser ("Zeroconf browser", "DHCP browser", "SSDP browser").

```yaml runspec=primary
version: 2
source:
  kind: action
  id: network-discovery-open-browser
operations:
  - call:
      surface: web
      module: network-discovery
      verb: openBrowser
    body:
      method: $METHOD
    assert:
      - expr: '.data.arrived == true'
        check: the method's browser opened
```
