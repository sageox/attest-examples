---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the custom card \"{card}\" working on the dashboard \"{title}\""
---

# Verification: The custom card works

Opens the dashboard afresh: the card draws with its title and its clock runs.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-resources-custom-card-working
operations:
  - call:
      surface: web
      module: dashboard-resources
      verb: customCardWorking
    body:
      card: $CARD
      title: $TITLE
    assert:
      - expr: '.data.shown == true'
        check: the custom card is on the dashboard
      - expr: '.data.ticking == true'
        check: the card's own code runs, so its clock moves
      - expr: '.data.error == false'
        check: no card on the dashboard is broken
```
