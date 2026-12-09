---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} points at the \"{card}\" card while editing the dashboard \"{title}\""
---

# Business Action: Point at a card

Edits the dashboard and rests the mouse on the card. Home Assistant draws a
card's edit button and menu only while the pointer is over it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-point-at-card
operations:
  - call:
      surface: web
      module: harness-input
      verb: pointAtCard
    body:
      title: $TITLE
      card: $CARD
    assert:
      - expr: '.data.hiddenBefore == true'
        check: the card's menu was not showing before the pointer reached it
      - expr: '.data.shownOnHover == true'
        check: the card's menu appeared under the pointer
```
