---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} clears both addresses again"
---

# Business Action: Clear both addresses

The Internet address emptied and the local address set back to "Automatic", then Save: how the fixture starts, since the addresses belong to the whole installation.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: network-clear-urls
operations:
  - call:
      surface: web
      module: network
      verb: clearUrls
    assert:
      - expr: '.data.cleared == true'
        check: Home Assistant has no address set again
```
