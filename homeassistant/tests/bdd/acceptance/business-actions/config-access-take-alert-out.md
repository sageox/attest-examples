---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} takes the alert out of configuration.yaml again"
---

# Business Action: Take the alert out again

The fixture's configuration.yaml back, the toggle helpers reloaded,
Downloader removed, then a restart: alerts only leave at startup, and the
garage notifications go with it (Home Assistant keeps them in memory only).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-take-alert-out
operations:
  - call:
      surface: web
      module: config-access
      verb: takeAlertOut
    assert:
      - expr: '.data.placed == true'
        check: the original configuration.yaml is back
      - expr: '.data.reloaded == true'
        check: the toggle helpers were reloaded
      - expr: '.data.downloaderRemoved == true'
        check: the Downloader integration this scenario added is gone
      - expr: '.data.restarted == true'
        check: Home Assistant restarted and came back
      - expr: '.data.alertGone == true'
        check: the alert is gone
```
