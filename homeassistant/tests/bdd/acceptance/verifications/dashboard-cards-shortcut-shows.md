---
doc-audience: human
status: validated
aliases:
  verification:
    - "the shortcut card should show the title and icon of the {to} dashboard"
---

# Verification: The shortcut card shows the dashboard

Reads the shortcut card's title and icon and compares them with the ones the sidebar shows for that dashboard.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-shortcut-shows
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: shortcutShows
    body:
      to: $TO
    assert:
      - expr: '.data.matches == true'
        check: the card picked up the dashboard's own title and icon without anyone typing them
```
