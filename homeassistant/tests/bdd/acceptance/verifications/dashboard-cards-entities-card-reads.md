---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the entities card on the dashboard \"{title}\" read \"{name}\""
    - "{persona} should see the entities card on the dashboard \"{title}\" read \"{name}\" without editing the card"
---

# Verification: The entities card reads the name

Opens the dashboard fresh and reads the name on each row of the entities card: the device name followed by the reading.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-entities-card-reads
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: entitiesCardReads
    body:
      title: $TITLE
      name: $NAME
    assert:
      - expr: '.data.reads == true'
        check: the card names the reading the way Home Assistant names it now
```
