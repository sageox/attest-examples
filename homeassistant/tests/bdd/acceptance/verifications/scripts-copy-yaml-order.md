---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the copy's YAML in the same order as the original: the name, the variable, then the steps"
---

# Verification: The copy's YAML keeps the original's order

frontend#54528 (broken in 2026.9.4): duplicating a script reordered its YAML sections. Reads the top-level keys the YAML editor shows, in order.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-copy-yaml-order
operations:
  - call:
      surface: web
      module: scripts
      verb: yamlOrder
    assert:
      - expr: '.data.nameFirst == true'
        check: the copy's YAML starts with its name
      - expr: '.data.variableBeforeSteps == true'
        check: the variable comes before the steps, as in the original
```
