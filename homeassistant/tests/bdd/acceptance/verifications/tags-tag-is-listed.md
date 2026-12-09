---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the tag in the tag list"
---

# Verification: The tag is listed

Settings > Tags, as it shows now (it follows a reload), lists the tag added in this scenario.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tags-tag-is-listed
operations:
  - call:
      surface: web
      module: automations
      verb: tagListed
    assert:
      - expr: '.data.listed == true'
        check: the tag is listed under its name
```
