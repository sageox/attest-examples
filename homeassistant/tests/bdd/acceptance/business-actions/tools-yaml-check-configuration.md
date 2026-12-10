---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} checks the configuration"
---

# Business Action: Check the configuration

Tools > YAML > Check configuration, and what Home Assistant answers.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-yaml-check-configuration
operations:
  - call:
      surface: web
      module: tools
      verb: checkConfiguration
    assert:
      - expr: '.data.checked == true'
        check: Home Assistant answered the check
```
