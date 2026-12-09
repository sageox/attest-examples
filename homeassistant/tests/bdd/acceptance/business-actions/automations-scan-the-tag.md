---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} scans the tag"
---

# Business Action: Scan the tag

No phone in a container: fires the same "tag_scanned" event a companion-app scan produces, with this tag's id, from Developer tools > Events.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-scan-the-tag
operations:
  - call:
      surface: web
      module: automations
      verb: scanTag
    assert:
      - expr: '.data.fired == true'
        check: Home Assistant received the tag scan
```
