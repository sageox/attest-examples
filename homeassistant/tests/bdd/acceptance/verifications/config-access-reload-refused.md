---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be told the reload failed because the configuration is not valid"
---

# Verification: The reload was refused

The alert Quick reload brought: "Failed to reload configuration", because
the configuration is not valid, naming configuration.yaml.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-reload-refused
operations:
  - call:
      surface: web
      module: config-access
      verb: reloadRefusedShown
    assert:
      - expr: '.data.failed == true'
        check: "Home Assistant said the reload failed"
      - expr: '.data.notValid == true'
        check: "it said the configuration is not valid"
      - expr: '.data.namesFile == true'
        check: "it named configuration.yaml"
```
