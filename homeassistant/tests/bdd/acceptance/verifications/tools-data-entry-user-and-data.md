---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see Casey as the user and the data the action was called with"
---

# Verification: Who made the call, and with what

The entry names Casey Example and shows the data the action was called with, the fan among it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-data-entry-user-and-data
operations:
  - call:
      surface: web
      module: tools-data
      verb: entryDetail
    body:
      person: "Casey Example"
    assert:
      - expr: '.data.byPerson == true'
        check: the entry names Casey
      - expr: '.data.switchesOff == true'
        check: the call switched the fan off
      - expr: '.data.dataShown == true'
        check: the entry shows the data the action was called with
      - expr: '.data.dataNamesTarget == true'
        check: the data names the fan
```
