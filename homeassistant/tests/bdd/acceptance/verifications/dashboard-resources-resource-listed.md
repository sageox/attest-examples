---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the resource \"{card}\" in the list of resources"
    - "the resource \"{card}\" should still be in the list of resources after the reload"
---

# Verification: The resource is in the list

Opens the list of resources afresh and finds this scenario's resource.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-resources-resource-listed
operations:
  - call:
      surface: web
      module: dashboard-resources
      verb: resourceListed
    body:
      card: $CARD
    assert:
      - expr: '.data.listed == true'
        check: the resource is kept in the list
```
