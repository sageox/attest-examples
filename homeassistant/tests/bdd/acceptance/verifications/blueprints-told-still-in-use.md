---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be told that the automation \"{automation_name}\" still uses it"
---

# Verification: Told the blueprint is still in use

Home Assistant refuses to delete a blueprint in use and lists the automations that use it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: blueprints-told-still-in-use
operations:
  - call:
      surface: web
      module: automations
      verb: toldStillInUse
    body:
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.refused == true'
        check: Home Assistant says the blueprint is in use
      - expr: '.data.namesTheAutomation == true'
        check: it names the automation
```
