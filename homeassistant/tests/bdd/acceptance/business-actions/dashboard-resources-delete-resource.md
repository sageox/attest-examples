---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the resource \"{card}\""
---

# Business Action: Delete a resource

In the list of resources: the resource's delete button, confirm, and "Not now"
to refreshing straight away.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-resources-delete-resource
operations:
  - call:
      surface: web
      module: dashboard-resources
      verb: deleteResource
    body:
      card: $CARD
    assert:
      - expr: '.data.deleted == true'
        check: the resource left the list
```
