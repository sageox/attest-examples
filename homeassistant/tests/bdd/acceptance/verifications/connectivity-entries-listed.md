---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see an entry for each of the networks \"{first}\", \"{second}\" and \"{third}\""
---

# Verification: Connectivity lists each network

Reads the entries Connectivity lists by their names.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-entries-listed
operations:
  - call:
      surface: web
      module: connectivity
      verb: networkEntries
    body:
      first: $FIRST
      second: $SECOND
      third: $THIRD
    assert:
      - expr: '.data.allListed == true'
        check: each network has its entry in Connectivity
```
