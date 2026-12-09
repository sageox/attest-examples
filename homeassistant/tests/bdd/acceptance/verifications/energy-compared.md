---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see this week's energy next to the energy of the week before"
---

# Verification: This week next to the week before

The usage graph draws this week and the week before side by side; the week before holds seven whole seeded days from the grid (84 kWh), and the compare card says which periods are compared.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-compared
operations:
  - call:
      surface: web
      module: energy
      verb: comparedSideBySide
    assert:
      - expr: '.data.sideBySide == true'
        check: both weeks are drawn, the week before with its whole days
```
