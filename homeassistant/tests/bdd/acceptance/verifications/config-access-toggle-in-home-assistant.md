---
doc-audience: human
status: draft
aliases:
  verification:
    - "the toggle \"{helper}\" should be in Home Assistant"
---

# Verification: A toggle from configuration.yaml is loaded

Home Assistant (its REST state, read-only) has an entity with the name:
the YAML that defines it was reloaded. Waits up to 15 s, since an
automation's reload lands a moment after the press that asked for it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-toggle-in-home-assistant
operations:
  - call:
      surface: web
      module: config-access
      verb: helperInHomeAssistant
    body:
      helper: $HELPER
      expect: present
    assert:
      - expr: '.data.exists == true'
        check: "the toggle was loaded: the YAML configuration was reloaded"
```
