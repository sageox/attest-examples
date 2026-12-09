---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a custom integration named \"{name}\" that fails every time Home Assistant starts"
---

# Business Action: A custom integration that fails every time Home Assistant starts

"Broken example" is synthetic test data: three files in custom_components
whose setup always raises. The fixture has no file editor, so the Downloader
integration saves them from the corpus
(fixtures/blueprints/custom-broken-example-*.yaml) and is removed again; Home
Assistant restarts to find the integration, the owner adds it from Settings,
and on the next start it fails. Restarts: tag the scenario @restart.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: system-restart-broken-custom-integration
operations:
  - call:
      surface: web
      module: system-restart
      verb: installBrokenCustomIntegration
    body:
      name: $NAME
    assert:
      - expr: '.data.downloader == true'
        check: the Downloader integration was set up to write the files
      - expr: '.data.placed == 3'
        check: all three files of the custom integration were saved
      - expr: '.data.downloaderRemoved == true'
        check: the Downloader integration was removed again
      - expr: '.data.restarted == true'
        check: Home Assistant restarted to find the custom integration
  - call:
      surface: web
      module: system-restart
      verb: addBrokenCustomIntegration
    body:
      name: $NAME
    assert:
      - expr: '.data.added == true'
        check: the custom integration was added from Settings
      - expr: '.data.restarted == true'
        check: Home Assistant restarted with it added
      - expr: '.data.failing == true'
        check: Integrations says it failed to set up on that start
```
