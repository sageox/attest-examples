---
doc-audience: human
status: validated
aliases:
  verification:
    - "the country and the language should be back the way they were"
---

# Verification: Country and language back

What Home Assistant saved: the country and the language the scenario found.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-general-region-back
operations:
  - call:
      surface: web
      module: system-general
      verb: regionBack
    assert:
      - expr: '.data.back == true'
        check: the country and the language are what they were before
```
