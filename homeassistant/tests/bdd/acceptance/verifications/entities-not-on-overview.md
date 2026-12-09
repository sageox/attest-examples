---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the \"{entity_name}\" on the Overview dashboard"
---

# Verification: A hidden entity is off the Overview

The Overview's Devices page (devices without an area, where this demo switch shows) draws its other devices but not the hidden one.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-not-on-overview
operations:
  - call:
      surface: web
      module: entities
      verb: onOverview
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.absent == true'
        check: a hidden entity no longer clutters the Overview
```
