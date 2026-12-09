---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see \"{automation}\" in the automation editor as read-only"
---

# Verification: An automation from another file is read-only

Opens the automation from the automation list: Home Assistant shows it,
with its notice that it cannot be edited from the UI because it is not in
automations.yaml.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-automation-read-only
operations:
  - call:
      surface: web
      module: config-access
      verb: openYamlAutomation
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.readOnly == true'
        check: the automation is shown read-only with the notice
      - expr: '.data.loadedCleanly == true'
        check: Home Assistant showed no error loading it
```
