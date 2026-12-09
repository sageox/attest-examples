---
doc-audience: human
status: validated
aliases:
  verification:
    - "the entities list should still be filtered to the integration \"{integration}\" and the label \"{label_name}\""
---

# Verification: The entities list kept its filters

Reads the filter pane and the rows after coming back: the same integration and label are applied, and the list still narrows to the one entity it showed before.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-still-filtered
operations:
  - call:
      surface: web
      module: entities
      verb: stillFiltered
    body:
      integration: $INTEGRATION
      label: $LABEL_NAME
    assert:
      - expr: '.data.integration == true'
        check: the integration filter is still applied
      - expr: '.data.label == true'
        check: the label filter is still applied
      - expr: '.data.same == true'
        check: the list still narrows to the same entity
```
