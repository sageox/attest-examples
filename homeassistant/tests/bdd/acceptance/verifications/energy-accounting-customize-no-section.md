---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not be offered a \"{section}\" section in Customize cards"
---

# Verification: energy-accounting-customize-no-section

A section whose cards all need a source that is not configured is not listed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-customize-no-section
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: customizeShows
    body:
      section: $SECTION
      listed: false
    assert:
      - expr: '.data.matches == true'
        check: a section with no available card was listed
```
