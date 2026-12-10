---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes and uninstalls \"{repository}\" from the Marketplace"
---

# Business Action: Delete and uninstall from the Marketplace

Uninstall from the repository menu and, since it is set up, Delete and
uninstall, confirmed. Puts Home Assistant back the way the scenario found it,
apart from the restart it then asks for.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: marketplace-delete-and-uninstall
operations:
  - call:
      surface: web
      module: marketplace
      verb: uninstall
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.uninstalled == true'
        check: the integration is uninstalled
```
