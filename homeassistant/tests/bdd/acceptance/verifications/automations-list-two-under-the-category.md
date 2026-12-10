---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the automations \"{first}\" and \"{second}\" under \"{category}\" in the automation list"
---

# Verification: Both automations are under the category heading

The grouped list shows the category's heading with both automations below it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-list-two-under-the-category
operations:
  - call:
      surface: web
      module: automations
      verb: underHeading
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.firstUnder == true'
        check: the first automation is filed under the category
      - expr: '.data.secondUnder == true'
        check: the second automation is filed under the category
```
