---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see in the automation's last run that scanning the tag started it and the cover was opened"
---

# Verification: The last run was the tag scan opening the cover

The trace of this automation's latest run: started by the tag scan, then the Open cover action ran.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-last-run-tag-opened-cover
operations:
  - call:
      surface: web
      module: automations
      verb: lastRun
    body:
      steps:
        - "When scanning tag*"
        - "Open cover, executed"
    assert:
      - expr: '.data.traced == true'
        check: Home Assistant recorded a run of this automation
      - expr: '.data.seen[0] == true'
        check: the run was started by scanning the tag
      - expr: '.data.seen[1] == true'
        check: the run opened the cover
```
