---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets the address for use outside the home to \"{url}\""
---

# Business Action: Set the address for use outside the home

Settings > System > Network, "Home Assistant URL": the Internet address typed, then Save. Passes once Home Assistant reports the new address.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: network-set-external-url
operations:
  - call:
      surface: web
      module: network
      verb: setExternalUrl
    body:
      url: $URL
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the address for use outside the home
```
