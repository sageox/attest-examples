---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} uploads the backup of the old home that the browser downloaded"
---

# Business Action: Upload the old home's backup during onboarding

Chooses the backup file this scenario's browser downloaded from the old home
(an earlier step makes and downloads it), saved under the backup's name with
`.tar` as a browser would. Home Assistant uploads it at once and shows what
it holds, ready to restore.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: onboarding-upload-old-backup
operations:
  - call:
      surface: web
      module: onboarding
      verb: uploadOldBackup
    assert:
      - expr: '.data.uploaded == true'
        check: Home Assistant took the backup file and offered to restore it
      - expr: '.data.homeAssistantIncluded == true'
        check: the backup holds the old home's Home Assistant settings
      - expr: '.data.error == null'
        check: Home Assistant showed no error about the backup
```
