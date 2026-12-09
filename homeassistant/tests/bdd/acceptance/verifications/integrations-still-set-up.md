---
doc-audience: human
status: validated
aliases:
  verification:
    - "the integration \"{integration}\" should still be set up after the restart"
---

# Verification: Still set up after a restart

The scenario's Local calendar entry is listed on its integration page without a failure, and its calendar is live in Home Assistant again.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-still-set-up
operations:
  - call:
      surface: web
      module: integrations
      verb: calendarSetUp
    assert:
      - expr: '.data.listed == true'
        check: the entry is still there after the restart
      - expr: '.data.failed == false'
        check: it set up again without errors
      - expr: '.data.live == true'
        check: its calendar works again
```
