---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds an alert badge for the window \"{entity}\""
---

# Business Action: Add an alert badge

Add badge > By badge > Alert, picks the entity in its entity picker and saves the badge.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-add-alert-badge
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: addAlertBadge
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.added == true'
        check: the alert badge was saved
```
