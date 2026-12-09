---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} installs the update"
---

# Business Action: Install the update

The dialog's Update button; watches the install to the end, noting the progress the dialog shows.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: updates-install-the-update
operations:
  - call:
      surface: web
      module: updates
      verb: install
    assert:
      - expr: '.data.started == true'
        check: the update started installing
```
