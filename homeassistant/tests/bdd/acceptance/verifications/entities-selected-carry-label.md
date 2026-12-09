---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the label \"{label_name}\" on all three entities"
---

# Verification: The label is on all three

Reads the three entities' labels as the open page knows them from Home Assistant, leaving the selection in place.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-selected-carry-label
operations:
  - call:
      surface: web
      module: entities
      verb: selectedCarryLabel
    body:
      label: $LABEL_NAME
    assert:
      - expr: '.data.all == true'
        check: all three entities carry the label
```
