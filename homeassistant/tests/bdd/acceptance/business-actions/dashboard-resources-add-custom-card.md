---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the custom card \"{card}\" to the dashboard \"{title}\""
---

# Business Action: Add the custom card to a dashboard

Opens the dashboard afresh (it loads its resources), then Add card > By card >
the custom card from the picker, saved as it comes.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-resources-add-custom-card
operations:
  - call:
      surface: web
      module: dashboard-resources
      verb: addCustomCard
    body:
      card: $CARD
      title: $TITLE
    assert:
      - expr: '.data.added == true'
        check: the custom card was saved to the dashboard
```
