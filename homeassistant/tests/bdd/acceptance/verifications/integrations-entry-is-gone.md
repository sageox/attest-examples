---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the entry \"{calendar_name}\" under the integration \"{integration}\""
---

# Verification: The entry is gone

The integration's page no longer lists this entry. (Other scenarios may keep Local calendar entries of their own, so the check is on this entry, not the whole integration.)

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-entry-is-gone
operations:
  - call:
      surface: web
      module: integrations
      verb: entryGone
    body:
      name: $CALENDAR_NAME
    assert:
      - expr: '.data.gone == true'
        check: the deleted entry is gone
```
