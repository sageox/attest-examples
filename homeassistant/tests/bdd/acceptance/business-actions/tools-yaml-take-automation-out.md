---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} takes the automation \"{name}\" out of the YAML configuration again"
---

# Business Action: Take the hand-written automation out again

The automation is deleted the way a person does it (its editor's menu >
Delete), which takes it out of automations.yaml (first put right, if a typo
broke it) and makes Home Assistant forget it; then the Downloader integration
is removed. The instance is left as the scenario found it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-yaml-take-automation-out
operations:
  - call:
      surface: web
      module: tools
      verb: takeYamlAutomationOut
    body:
      name: $NAME
    assert:
      - expr: '.data.deleted == true'
        check: the automation was deleted
      - expr: '.data.downloaderRemoved == true'
        check: the Downloader integration was removed again
```
