---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates an automation from the tag that opens the \"{cover}\""
---

# Business Action: Make scanning the tag open a cover

The tag's menu > Create automation opens an automation that already starts when the tag is scanned; adds the Open cover action and saves it under the name HA gave it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-tag-opens-a-cover
operations:
  - call:
      surface: web
      module: automations
      verb: automationForTag
    assert:
      - expr: '.data.startsOnScan == true'
        check: the new automation starts when this tag is scanned
  - call:
      surface: web
      module: automations
      verb: addAction
    body:
      search: "open cover"
      choice: "Open cover"
      target: $COVER
      kind: "Cover"
    assert:
      - expr: '.data.added == true'
        check: the automation opens that cover
  - call:
      surface: web
      module: automations
      verb: saveKeepingName
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
