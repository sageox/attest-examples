---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be able to read the full error, not a cut-off line"
---

# Verification: The full error, not a cut-off line

The entry details show the whole message, every word of it, where the list line only had room for the start.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logs-read-the-full-error
operations:
  - call:
      surface: web
      module: logs
      verb: fullEntry
    assert:
      - expr: '.data.complete == true'
        check: the details show the whole error message
```
