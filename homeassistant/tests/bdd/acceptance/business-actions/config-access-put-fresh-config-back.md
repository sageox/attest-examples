---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} puts the original configuration.yaml back"
---

# Business Action: Put the original configuration.yaml back

This instance's own configuration.yaml back, Downloader removed, and a
restart to drop the trusted networks again.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-put-fresh-config-back
operations:
  - call:
      surface: web
      module: config-access
      verb: putFreshConfigBack
    assert:
      - expr: '.data.placed == true'
        check: "the original configuration.yaml is back"
      - expr: '.data.downloaderRemoved == true'
        check: "the Downloader integration this scenario added is gone"
      - expr: '.data.restarted == true'
        check: "Home Assistant restarted and came back"
```
