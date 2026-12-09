---
doc-audience: human
status: validated
aliases:
  verification:
    - "the badge should show the \"{entity}\" as closed on a plain background"
---

# Verification: The alert badge is plain again

Opens the dashboard fresh and reads the alert badge: it shows Closed with no alert color.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-badge-clear
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: alertBadgeShows
    body:
      entity: $ENTITY
      state: Closed
      alerting: false
    assert:
      - expr: '.data.matches == true'
        check: the badge goes back to plain once the window is closed
```
