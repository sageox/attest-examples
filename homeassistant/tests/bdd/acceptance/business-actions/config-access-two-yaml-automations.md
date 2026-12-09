---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} has two hand-written automations in automations.yaml, \"{first}\" and \"{second}\""
---

# Business Action: Two hand-written automations in automations.yaml

Writes automations.yaml with two automations the corpus defines ("Porch
light at dusk" and "Garage code reminder"), neither using secrets yet, and
reloads automations. Writing the file replaces whatever automations an
earlier scenario left on the instance.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-two-yaml-automations
operations:
  - call:
      surface: web
      module: config-access
      verb: haveTwoYamlAutomations
    assert:
      - expr: '.data.placed == true'
        check: automations.yaml was written
      - expr: '.data.reloaded == true'
        check: Home Assistant reloaded automations
      - expr: '.data.porch == true'
        check: the porch automation is loaded
      - expr: '.data.garage == true'
        check: the garage automation is loaded
```
