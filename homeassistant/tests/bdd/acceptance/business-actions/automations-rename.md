---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the automation to \"{new_name}\""
---

# Business Action: Rename the automation

Editor menu > Rename, types the new name (tagged per run) and confirms it. The new name shows in the editor header; it is saved by a later step.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-rename
operations:
  - call:
      surface: web
      module: automations
      verb: rename
    body:
      name: $NEW_NAME
    assert:
      - expr: '.data.renamed == true'
        check: the editor shows the new name
```
