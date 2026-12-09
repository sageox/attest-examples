---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} updates \"{repository}\" from the Marketplace"
---

# Business Action: Update from the Marketplace

The status card's Update, then Update in Home Assistant's update dialog.
Passes once Home Assistant reports the newest version installed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: marketplace-update
operations:
  - call:
      surface: web
      module: marketplace
      verb: update
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.updated == true'
        check: the update finished
```
