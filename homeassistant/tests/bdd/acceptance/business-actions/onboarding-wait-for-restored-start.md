---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} waits for Home Assistant to start again from the old home's backup"
---

# Business Action: Wait for the restored home to start

Waits on the restore screen while Home Assistant restores and starts again.
Done when it shows its sign-in page: the restored home is already set up, so
no onboarding is left.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: onboarding-wait-for-restored-start
operations:
  - call:
      surface: web
      module: onboarding
      verb: startedFromBackup
    assert:
      - expr: '.data.failed == false'
        check: Home Assistant did not report the restore as failed
      - expr: '.data.signInShown == true'
        check: Home Assistant started again from the backup and asked for a sign-in
```
