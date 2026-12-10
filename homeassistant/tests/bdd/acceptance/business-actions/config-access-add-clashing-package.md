---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} adds a package \"{package}\" to configuration.yaml whose toggle helper reuses the key of \"{helper}\""
---

# Business Action: Add a package whose key clashes with configuration.yaml

configuration.yaml gains a package (`homeassistant: packages:`) whose
toggle helper uses the same key as the one already in the file. Written, not
yet reloaded.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-add-clashing-package
operations:
  - call:
      surface: web
      module: config-access
      verb: addClashingPackage
    assert:
      - expr: '.data.placed == true'
        check: configuration.yaml was written with the package
```
