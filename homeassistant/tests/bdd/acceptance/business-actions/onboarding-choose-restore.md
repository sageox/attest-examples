---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} chooses to restore from a backup instead of creating a new smart home"
---

# Business Action: Choose to restore a backup during onboarding

On the welcome screen, under "Or restore", chooses "Upload backup" and waits
for the screen that asks for the backup file.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: onboarding-choose-restore
operations:
  - call:
      surface: web
      module: onboarding
      verb: chooseRestore
    assert:
      - expr: '.data.offered == true'
        check: Home Assistant asked for the backup file to restore
```
