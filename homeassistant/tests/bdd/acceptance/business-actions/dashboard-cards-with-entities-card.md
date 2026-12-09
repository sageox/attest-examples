---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with an entities card listing the \"{reading}\" reading of the device \"{device}\" without a custom name"
---

# Business Action: Has a dashboard with an entities card for a reading

Makes sure the device has the name its integration gave it, then makes the dashboard (with a random tag) holding one entities card that lists the reading with no name of its own.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-cards-with-entities-card
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: dashboardWithEntitiesCard
    body:
      title: $TITLE
      device: $DEVICE
      reading: $READING
    assert:
      - expr: '.data.ready == true'
        check: the dashboard holds the entities card
    exports:
      DASHBOARD_PATH: .data.path
      DASHBOARD_TITLE: .data.title
```
