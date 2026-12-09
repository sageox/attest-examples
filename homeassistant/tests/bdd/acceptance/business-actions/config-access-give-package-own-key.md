---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} gives the toggle helper in the package \"{package}\" a key of its own"
---

# Business Action: Give the package's helper a key of its own

The fix the packages docs ask for: the package's toggle helper gets a key
no other part of the configuration uses. Written, not yet reloaded.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-give-package-own-key
operations:
  - call:
      surface: web
      module: config-access
      verb: givePackageOwnKey
    assert:
      - expr: '.data.placed == true'
        check: configuration.yaml was written with the renamed key
```
