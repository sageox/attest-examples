---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be told the repository cannot be removed while an app from it is installed"
---

# Verification: Removal refused while an app is installed

What the Remove control showed: greyed out, with the tooltip "In use by
installed apps". The repository was not removed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-repository-removal-refused
operations:
  - call:
      surface: web
      module: config-access
      verb: repositoryRemovalRefused
    assert:
      - expr: '.data.notOffered == true'
        check: "Remove could not be pressed while an app from the repository is installed"
      - expr: '.data.saysInUse == true'
        check: "Home Assistant said why: the repository is in use by installed apps"
```
