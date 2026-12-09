---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a shortcut card that goes to \"{destination}\""
---

# Business Action: Add a shortcut card

The shortcut card introduced in 2026.5: a one-tap button to another page.
Edits the dashboard, adds a Shortcut card, picks the destination, saves the
card and leaves edit mode. No label or icon is typed: the card is expected to
name itself after the destination.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-add-a-shortcut-card
operations:
  - call:
      surface: web
      module: dashboards
      verb: addShortcut
    body:
      destination: $DESTINATION
    assert:
      - expr: '.data.added == true'
        check: the shortcut card was saved to the dashboard
```
