---
doc-audience: human
status: validated
aliases:
  verification:
    - "the home name \"{home_name}\" should still be set after the restart"
---

# Verification: The home's name is kept

Opens Settings > System > General afresh: the name field shows the new name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-general-home-name-kept
operations:
  - call:
      surface: web
      module: system-general
      verb: shown
    assert:
      - expr: '.data.loaded == true'
        check: the General page drew its settings
      - expr: '.data.name == $HOME_NAME'
        check: the home keeps its new name
```
