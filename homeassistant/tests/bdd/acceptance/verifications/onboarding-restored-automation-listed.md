---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the automation \"{automation_name}\" from the old home in the automation list"
---

# Verification: The old home's automation is back after a restore

On the restored install (never the old home), Settings > Automations lists
the automation saved in the old home before the backup, under its exact
per-run name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: onboarding-restored-automation-listed
operations:
  - call:
      surface: web
      module: onboarding
      verb: onNewInstall
    body:
      automation: $AUTOMATION_NAME
    assert:
      - expr: '.data.onNewInstall == true'
        check: the automation list is read on the restored install
      - expr: '.data.namedInStep == true'
        check: the automation looked for is the one saved in the old home under that name
  - call:
      surface: web
      module: automations
      verb: listed
    assert:
      - expr: '.data.listed == true'
        check: the automation from the old home is listed after the restore
```
