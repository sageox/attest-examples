---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the update installed"
---

# Verification: The update is installed

Home Assistant reports the latest version installed, and the dialog shows that version.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: updates-update-installed
operations:
  - call:
      surface: web
      module: updates
      verb: installed
    assert:
      - expr: '.data.installed == true'
        check: Home Assistant reports the update installed
      - expr: '.data.versionShown == true'
        check: the dialog shows the new version
```
