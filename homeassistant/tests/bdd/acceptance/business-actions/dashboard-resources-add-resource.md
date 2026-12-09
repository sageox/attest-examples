---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the resource \"{card}\" from the local files"
---

# Business Action: Add a resource from the local files

Settings > Dashboards > menu > Resources > Add resource: the card's /local/ URL,
JavaScript module, Create.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-resources-add-resource
operations:
  - call:
      surface: web
      module: dashboard-resources
      verb: addResourceFromLocalFiles
    body:
      card: $CARD
    assert:
      - expr: '.data.listed == true'
        check: the new resource shows in the list
```
