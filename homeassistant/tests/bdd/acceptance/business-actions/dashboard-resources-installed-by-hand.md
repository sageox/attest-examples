---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has installed the custom card \"{card}\" by hand in the local files"
---

# Business Action: A custom card installed by hand

The card's file is in the config folder's www folder, where a person copies it
by hand; Home Assistant serves it at /local/. Opens it there to be sure.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-resources-installed-by-hand
operations:
  - call:
      surface: web
      module: dashboard-resources
      verb: installedByHand
    body:
      card: $CARD
    assert:
      - expr: '.data.served == true'
        check: the card's file is in the local files, where a resource can load it
```
