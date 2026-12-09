---
doc-audience: human
status: draft
aliases:
  verification:
    - "the toggle \"{helper}\" should not be in Home Assistant"
---

# Verification: A toggle from configuration.yaml is not loaded

Home Assistant (its REST state, read-only) has no entity with the name:
nothing reloaded the YAML that defines it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-toggle-not-in-home-assistant
operations:
  - call:
      surface: web
      module: config-access
      verb: helperInHomeAssistant
    body:
      helper: $HELPER
      expect: absent
    assert:
      - expr: '.data.absent == true'
        check: "the toggle was not loaded: nothing reloaded the YAML configuration"
```
