---
doc-audience: human
status: validated
aliases:
  verification:
    - "the time zone \"{time_zone}\" should still be set after the restart"
---

# Verification: The time zone is kept

Opens Settings > System > General afresh: the time zone field holds the chosen zone.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-general-time-zone-kept
operations:
  - call:
      surface: web
      module: system-general
      verb: shown
    assert:
      - expr: '.data.loaded == true'
        check: the General page drew its settings
      - expr: '.data.timeZone == $TIME_ZONE'
        check: the home keeps its new time zone
```
