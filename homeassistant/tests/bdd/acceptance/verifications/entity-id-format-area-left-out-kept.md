---
doc-audience: human
status: validated
aliases:
  verification:
    - "the choice to leave the area name out should still be selected after the restart"
---

# Verification: The format is kept

Opens Settings > System > Entity ID format afresh: the format still has no "Area" part.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entity-id-format-area-left-out-kept
operations:
  - call:
      surface: web
      module: entity-id-format
      verb: partsShown
    assert:
      - expr: '.data.areaLeftOut == true'
        check: the entity ID format still leaves the area out
```
