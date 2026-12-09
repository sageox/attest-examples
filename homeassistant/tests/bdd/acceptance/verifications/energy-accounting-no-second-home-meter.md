---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not be offered a second home meter"
---

# Verification: energy-accounting-no-second-home-meter

Home consumption lists the one meter and has no Add home meter button.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-no-second-home-meter
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: homeMeterOffered
    body:
      offered: false
    assert:
      - expr: '.data.matches == true'
        check: a second home meter could be added
      - expr: '.data.listed == true'
        check: the home meter was not listed
```
