---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be able to read the release notes"
---

# Verification: Can read the release notes

The dialog shows the release notes.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: updates-read-release-notes
operations:
  - call:
      surface: web
      module: updates
      verb: releaseNotes
    assert:
      - expr: '.data.shown == true'
        check: the release notes are shown
```
