---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the error \"{text}\" in the logs"
---

# Verification: The error is no longer in the logs

Opens the logs afresh: the entry this scenario logged is no longer listed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logs-error-not-listed
operations:
  - call:
      surface: web
      module: logs
      verb: entryListed
    body:
      text: $TEXT
      expect: "absent"
    assert:
      - expr: '.data.loaded == true'
        check: the logs loaded
      - expr: '.data.listed == false'
        check: the logged error is gone
```
