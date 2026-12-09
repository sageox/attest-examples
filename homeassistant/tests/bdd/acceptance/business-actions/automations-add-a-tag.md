---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a tag named \"{tag_name}\""
---

# Business Action: Add a tag

Settings > Tags > Add tag, named (tagged per run) and created.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-add-a-tag
operations:
  - call:
      surface: web
      module: automations
      verb: createTag
    body:
      name: $TAG_NAME
    assert:
      - expr: '.data.listed == true'
        check: the new tag is listed
```
