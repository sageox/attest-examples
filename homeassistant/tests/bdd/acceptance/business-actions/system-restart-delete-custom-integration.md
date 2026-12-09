---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the custom integration \"{name}\""
---

# Business Action: Delete the custom integration

Settings > Integrations > the integration, its entry's menu, Delete,
confirmed. For the corpus's "Broken example", deleting it also removes its
files.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: system-restart-delete-custom-integration
operations:
  - call:
      surface: web
      module: system-restart
      verb: deleteBrokenCustomIntegration
    body:
      name: $NAME
    assert:
      - expr: '.data.confirmed == true'
        check: Home Assistant took the delete
```
