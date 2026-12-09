---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" showing what the \"{meter}\" used yesterday"
---

# Business Action: A dashboard showing a meter's use yesterday

Makes a dashboard (named with a per-run suffix) holding one statistic card:
the meter's change over yesterday, read from Home Assistant's long-term
statistics. On the `ready` instance those statistics are seeded by
`scripts/ha.sh up` (see the ha-bdd-author skill for the numbers). Delete it
at the end with "deletes the dashboard".

```yaml runspec=fast
version: 2
source:
  kind: action
  id: common-yesterday-card
operations:
  - call:
      surface: web
      module: fixture
      verb: yesterdayCard
    body:
      title: $TITLE
      meter: $METER
    assert:
      - expr: '.data.made == true'
        check: the dashboard with the card was made
```
