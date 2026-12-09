---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} adds the toggle \"{helper}\" to configuration.yaml"
---

# Business Action: Add a toggle to configuration.yaml

Writes configuration.yaml with the "Reload request" button, the automation
that reloads all configuration when it is pressed, and the named toggle
(through Downloader). Nothing is loaded until something reloads the YAML.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-add-reload-proof
operations:
  - call:
      surface: web
      module: config-access
      verb: addReloadProof
    body:
      helper: $HELPER
    assert:
      - expr: '.data.placed == true'
        check: configuration.yaml was written
      - expr: '.data.notYetLoaded == true'
        check: the toggle is not in Home Assistant before a reload
```
