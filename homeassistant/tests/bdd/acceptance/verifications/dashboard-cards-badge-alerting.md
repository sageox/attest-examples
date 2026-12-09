---
doc-audience: human
status: validated
aliases:
  verification:
    - "the badge should show the \"{entity}\" as open on a colored background"
---

# Verification: The alert badge lights up

Opens the dashboard fresh and reads the alert badge: it shows Open and has an alert color behind it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-badge-alerting
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: alertBadgeShows
    body:
      entity: $ENTITY
      state: Open
      alerting: true
    assert:
      - expr: '.data.matches == true'
        check: the badge lights up while the window is open
```
