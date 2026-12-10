---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see what the backup contains"
---

# Verification: What the backup contains

The backup's page lists what it holds: Home Assistant's settings and history.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: backups-see-what-it-contains
operations:
  - call:
      surface: web
      module: backups
      verb: contents
    assert:
      - expr: '.data.settings == true'
        check: the backup holds Home Assistant's settings
      - expr: '.data.history == true'
        check: the backup holds the history
```
