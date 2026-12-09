---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the house water split into the garden, the pool and the rest"
---

# Verification: Where the house's water goes

The water flow chart splits the house meter's water into the garden, the pool and the rest, which add up to the house's total, in the seeded day's shares: garden 30 %, pool 20 %, the house's own use 50 % (of 400 L).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-water-split
operations:
  - call:
      surface: web
      module: energy
      verb: waterSplit
    body:
      source: House water meter
      devices: Garden water meter|Pool water meter
    assert:
      - expr: '.data.addsUp == true'
        check: the garden, the pool and the rest add up to the house's water
      - expr: '.data.shares == true'
        check: each takes its share of the day's house water
```
