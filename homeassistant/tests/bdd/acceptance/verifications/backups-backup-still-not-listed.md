---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still not see the backup \"{backup_name}\" in the backup list after the reload"
---

# Verification: The backup is still gone after a reload

Reads the reloaded list in place: the backup is still gone.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: backups-backup-still-not-listed
operations:
  - call:
      surface: web
      module: backups
      verb: listed
    body:
      name: $BACKUP_NAME
      expect: "absent"
      inPlace: "yes"
    assert:
      - expr: '.data.listed == false'
        check: the backup is still gone
```
