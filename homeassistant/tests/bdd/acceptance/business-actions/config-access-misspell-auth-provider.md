---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} misspells an auth provider in configuration.yaml"
---

# Business Action: Misspell an auth provider

configuration.yaml names an auth provider "trusted_network" (for
"trusted_networks"). Home Assistant cannot load it when it starts.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-misspell-auth-provider
operations:
  - call:
      surface: web
      module: config-access
      verb: misspellAuthProvider
    assert:
      - expr: '.data.placed == true'
        check: "configuration.yaml was written with the misspelling"
```
