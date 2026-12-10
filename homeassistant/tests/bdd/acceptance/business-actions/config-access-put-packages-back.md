---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} puts the original configuration.yaml back and reloads the toggle helpers"
---

# Business Action: Put the original configuration.yaml back

The fixture's own configuration.yaml is written back and the toggle
helpers reloaded, which takes the YAML helpers out of Home Assistant again;
Downloader is removed. The next scenario on the instance finds it as it was.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-put-packages-back
operations:
  - call:
      surface: web
      module: config-access
      verb: putPackagesBack
    assert:
      - expr: '.data.placed == true'
        check: the original configuration.yaml is back
      - expr: '.data.reloaded == true'
        check: Home Assistant reloaded the toggle helpers
      - expr: '.data.downloaderRemoved == true'
        check: the Downloader integration this scenario added is gone
```
