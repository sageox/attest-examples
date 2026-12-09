---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} puts the original configuration.yaml back and reloads all YAML configuration"
---

# Business Action: Put the original configuration.yaml back and reload

The fixture's configuration.yaml is written back and Tools > YAML > All
YAML configuration reloads it, which takes the button, the automation and the
toggles out again; Downloader is removed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-put-reload-back
operations:
  - call:
      surface: web
      module: config-access
      verb: putReloadConfigurationBack
    assert:
      - expr: '.data.placed == true'
        check: the original configuration.yaml is back
      - expr: '.data.reloaded == true'
        check: Home Assistant reloaded all YAML configuration
      - expr: '.data.downloaderRemoved == true'
        check: the Downloader integration this scenario added is gone
```
