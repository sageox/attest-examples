---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the backup \"{backup_name}\" in the backup list"
---

# Verification: The backup is gone

The backup list (opened afresh) no longer holds it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: backups-backup-not-listed
operations:
  - call:
      surface: web
      module: backups
      verb: listed
    body:
      name: $BACKUP_NAME
      expect: "absent"
    assert:
      - expr: '.data.listed == false'
        check: the backup is gone from the list
```
