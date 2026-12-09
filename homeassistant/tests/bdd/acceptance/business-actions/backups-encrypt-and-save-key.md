---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on encryption and saves the encryption key"
---

# Business Action: Turn on encryption and save the key

Backups > This system: Turn on encryption (if off); then the overview's encryption key: Download emergency kit.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: backups-encrypt-and-save-key
operations:
  - call:
      surface: web
      module: backups
      verb: encryptAndSaveKey
    assert:
      - expr: '.data.encrypted == true'
        check: this system's backups are encrypted
      - expr: '.data.kitDownloaded == true'
        check: the emergency kit with the key was downloaded
```
