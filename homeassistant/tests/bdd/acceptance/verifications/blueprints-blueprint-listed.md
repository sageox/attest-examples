---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the blueprint \"{blueprint}\" in the blueprint list"
    - "{persona} should still see the blueprint \"{blueprint}\" in the blueprint list"
---

# Verification: The blueprint is listed

Settings > Blueprints lists this run's import under its name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: blueprints-blueprint-listed
operations:
  - call:
      surface: web
      module: automations
      verb: blueprintListed
    body:
      name: $BLUEPRINT
    assert:
      - expr: '.data.listed == true'
        check: this run's blueprint is listed
      - expr: '.data.named == true'
        check: it shows its name
```
