---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should find \"{meter}\" as the grid consumption in the energy settings"
---

# Verification: The energy settings came along

Settings > Dashboards > Energy: the grid consumption is the meter, as on
the old home.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-grid-setting-kept
operations:
  - call:
      surface: web
      module: energy
      verb: sourcesListed
    body:
      names: $METER
      tab: electricity
    assert:
      - expr: '.data.listed == true'
        check: "the energy settings came along with the backup"
```
