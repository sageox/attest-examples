---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the time zone to \"{time_zone}\""
---

# Business Action: Change the time zone

Settings > System > General, the time zone list, searched and picked by its zone name (e.g. "Pacific/Auckland"), then the regional Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: system-general-set-time-zone
operations:
  - call:
      surface: web
      module: system-general
      verb: setTimeZone
    body:
      zone: $TIME_ZONE
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the new time zone
```
