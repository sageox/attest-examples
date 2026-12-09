---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts adding the integration \"{integration}\" and submits the form without a calendar name"
---

# Business Action: Submit Local calendar without a name

Settings > Devices & services > Add integration, Local calendar, then Submit with the required calendar name left empty.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: integrations-submit-without-calendar-name
operations:
  - call:
      surface: web
      module: integrations
      verb: submitCalendarWithoutName
    assert:
      - expr: '.data.submitted == true'
        check: the form was submitted
```
