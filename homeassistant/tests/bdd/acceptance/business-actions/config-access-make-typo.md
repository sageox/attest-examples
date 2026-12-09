---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} makes a typo in configuration.yaml"
---

# Business Action: Make a typo in configuration.yaml

configuration.yaml gets a light group whose list of lights never closes (a
missing `]`): not valid YAML. Written through Downloader, not loaded.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-make-typo
operations:
  - call:
      surface: web
      module: config-access
      verb: makeTypo
    assert:
      - expr: '.data.placed == true'
        check: "configuration.yaml was written with the typo"
```
