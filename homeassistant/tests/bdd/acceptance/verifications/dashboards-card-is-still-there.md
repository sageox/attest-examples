---
doc-audience: human
status: validated
aliases:
  verification:
    - "the dashboard should still show the \"{shown_as}\" card after a reload"
---

# Verification: The card is still on the dashboard after a reload

Reloads the dashboard created in this scenario and lists its cards. A card
that only lived in the open tab would be gone.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-card-is-still-there
operations:
  - call:
      surface: web
      module: dashboards
      verb: dashboardAfterReload
    body:
      shownAs: $SHOWN_AS
    assert:
      - expr: '.data.hasCard == true'
        check: the card the owner added is saved on the dashboard
      - expr: '.data.hasIcon == true'
        check: the card shows an icon, not a blank square
```
