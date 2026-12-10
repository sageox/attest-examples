---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the home meter listed under the name of the home"
---

# Verification: energy-accounting-home-meter-named

With no display name entered, the home meter row carries the home's own name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-home-meter-named
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: homeMeterLabel
    assert:
      - expr: '.data.matches == true'
        check: the home meter was listed under another name
```
