---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has added an automation named \"{name}\" to the YAML configuration"
---

# Business Action: An automation added to the YAML configuration by hand

automations.yaml holds the automation, written the way a person's editor
writes it, and not yet loaded. The fixture has no file editor, so the
Downloader integration saves the file from the corpus
(fixtures/blueprints/config-automations-hallway.yaml); writing it replaces
whatever automations an earlier scenario left on this instance. The corpus has
one such automation, "Hallway light at dusk".

```yaml runspec=fast
version: 2
source:
  kind: action
  id: tools-yaml-add-automation-by-hand
operations:
  - call:
      surface: web
      module: tools
      verb: addYamlAutomation
    body:
      name: $NAME
    assert:
      - expr: '.data.downloader == true'
        check: the Downloader integration was set up to write the file
      - expr: '.data.placed == true'
        check: Home Assistant saved the hand-written automation into automations.yaml
      - expr: '.data.loadedBeforeReload == false'
        check: the automation is not loaded yet, so only a reload can bring it in
```
