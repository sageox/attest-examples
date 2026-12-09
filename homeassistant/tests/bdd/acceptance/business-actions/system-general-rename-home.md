---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the name of the home to \"{home_name}\""
---

# Business Action: Change the home's name

Settings > System > General, the home's name, then that card's Save. Passes once Home Assistant reports the new name.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: system-general-rename-home
operations:
  - call:
      surface: web
      module: system-general
      verb: renameHome
    body:
      name: $HOME_NAME
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the new name for the home
```
