---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a history graph card for the sensors \"{first}\" and \"{second}\" to the dashboard \"{title}\""
---

# Business Action: Add a history graph card

Add card > By card > History graph, lists the sensors in the card's code view, saves the card and leaves edit mode.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-add-history-graph
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: addHistoryGraph
    body:
      first: $FIRST
      second: $SECOND
      title: $TITLE
    assert:
      - expr: '.data.added == true'
        check: the history graph card was saved
```
