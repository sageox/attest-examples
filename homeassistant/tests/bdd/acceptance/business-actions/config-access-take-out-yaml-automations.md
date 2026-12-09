---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} takes the hand-written automations and the secret out again"
---

# Business Action: Take the hand-written automations out again

Puts the fixture's configuration.yaml back, writes both automations into
automations.yaml without the secret and deletes each in its editor (Home
Assistant takes it out of the file and forgets it), empties secrets.yaml and
the second file, and removes Downloader.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-take-out-yaml-automations
operations:
  - call:
      surface: web
      module: config-access
      verb: takeOutYamlAutomations
    assert:
      - expr: '.data.placed == true'
        check: the files were put back
      - expr: '.data.reloaded == true'
        check: Home Assistant reloaded automations
      - expr: '.data.deleted == true'
        check: both automations were deleted in the editor
      - expr: '.data.downloaderRemoved == true'
        check: the Downloader integration this scenario added is gone
```
