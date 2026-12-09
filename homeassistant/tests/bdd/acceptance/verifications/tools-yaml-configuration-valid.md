---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be told the configuration is valid"
---

# Verification: Told the configuration is valid

Tools > YAML says the configuration will not prevent Home Assistant from
starting.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-yaml-configuration-valid
operations:
  - call:
      surface: web
      module: tools
      verb: configurationValid
    assert:
      - expr: '.data.valid == true'
        check: Home Assistant says the configuration will not keep it from starting
```
