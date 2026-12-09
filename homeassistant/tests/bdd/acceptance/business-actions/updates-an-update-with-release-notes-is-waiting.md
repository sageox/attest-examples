---
doc-audience: human
status: validated
aliases:
  fast:
    - "an update with release notes is waiting to be installed"
---

# Business Action: An update with release notes is waiting

The demo's "Demo Update with Progress" (Philips Lamps Firmware), which has
release notes and reports its progress. If an earlier run left it installed,
Home Assistant is restarted first, since the demo builds its updates afresh
on start: use it only in a scenario tagged @restart.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: updates-an-update-with-release-notes-is-waiting
operations:
  - call:
      surface: web
      module: updates
      verb: waitingWithReleaseNotes
    assert:
      - expr: '.data.waiting == true'
        check: the update is waiting to be installed
```
