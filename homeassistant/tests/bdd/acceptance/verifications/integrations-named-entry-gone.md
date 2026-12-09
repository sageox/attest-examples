---
doc-audience: human
status: validated
aliases:
  verification:
    - "the entry \"{entry_name}\" should be gone from the integration \"{integration}\""
---

# Verification: The entry is gone

Home Assistant no longer has the entry's sensor.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-named-entry-gone
operations:
  - call:
      surface: web
      module: integrations
      verb: namedEntryGone
    body:
      name: $ENTRY_NAME
      integration: $INTEGRATION
    assert:
      - expr: '.data.gone == true'
        check: the entry and its sensor are gone
```
