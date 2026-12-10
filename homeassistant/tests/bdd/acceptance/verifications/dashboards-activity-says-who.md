---
doc-audience: human
status: validated
aliases:
  verification:
    - "Activity should show that \"{person}\" switched the \"{subject}\" off"
---

# Verification: Activity says who switched it off

The newest Activity entry for the device records the change and the person
who made it, so a household can tell who turned something off.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-activity-says-who
operations:
  - call:
      surface: web
      module: dashboards
      verb: latestActivity
    body:
      subject: $SUBJECT
      person: $PERSON
    assert:
      - expr: '.data.found == true'
        check: Activity lists the change at all
      - expr: '.data.state == "Off"'
        check: the newest entry for it says it went off
      - expr: '.data.byThatPerson == true'
        check: the entry names the person who switched it off
```
