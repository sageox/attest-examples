---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} ignores the repair for the sensor group \"{group}\""
---

# Business Action: Ignore the sensor group's repair

Opens the repair and presses Ignore.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: repairs-ignore-the-group-repair
operations:
  - call:
      surface: web
      module: repairs
      verb: ignoreRepair
    body:
      kind: "group"
      name: $GROUP
    assert:
      - expr: '.data.ignored == true'
        check: the repair left the list
```
