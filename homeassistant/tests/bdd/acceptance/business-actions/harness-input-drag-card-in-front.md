---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} drags the \"{card}\" card in front of the \"{before}\" card on the dashboard \"{title}\""
---

# Business Action: Drag a card in front of another

Edits the dashboard and drags one card over the leading half of another with a
real mouse (press, move, let go), then leaves edit mode. A sections dashboard
saves each move as it is made.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-drag-card-in-front
operations:
  - call:
      surface: web
      module: harness-input
      verb: dragCardInFrontOf
    body:
      title: $TITLE
      card: $CARD
      before: $BEFORE
    assert:
      - expr: '.data.dragged == true'
        check: the dragged card settled in front of the other while editing
```
