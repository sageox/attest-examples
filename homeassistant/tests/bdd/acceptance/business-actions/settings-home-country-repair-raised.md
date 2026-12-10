---
doc-audience: human
status: validated
aliases:
  fast:
    - "nobody has set the home's country, so Home Assistant has raised a repair about it"
---

# Business Action: The home has no country, so a repair is waiting

Home Assistant raises its "The country has not been configured" repair for a
home with no country set. Checks that precondition in HA's own configuration
(read-only), without opening any page, so the scenario's own visit to
Settings is the first time the repair is seen.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: settings-home-country-repair-raised
operations:
  - call:
      surface: web
      module: settings-home
      verb: countryRepairExpected
    assert:
      - expr: '.data.countryUnset == true'
        check: the home has no country set, so Home Assistant has a repair waiting about it
```
