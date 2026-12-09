---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the new backup in the backup list"
---

# Verification: The new backup is listed

The backup list holds the backup this scenario made.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: backups-new-backup-listed
operations:
  - call:
      surface: web
      module: backups
      verb: listed
    assert:
      - expr: '.data.listed == true'
        check: the new backup is listed
```
