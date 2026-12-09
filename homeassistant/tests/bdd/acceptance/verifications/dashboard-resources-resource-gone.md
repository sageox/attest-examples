---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the resource \"{card}\" in the list of resources"
---

# Verification: The resource left the list

Opens the list of resources afresh: this scenario's resource is not in it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-resources-resource-gone
operations:
  - call:
      surface: web
      module: dashboard-resources
      verb: resourceGone
    body:
      card: $CARD
    assert:
      - expr: '.data.gone == true'
        check: the deleted resource stays deleted
```
