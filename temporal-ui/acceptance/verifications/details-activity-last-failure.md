---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees that \"{activity}\" last failed with \"{message}\""
---

# Verification: A pending activity says why its last attempt failed

Reads the "Last Failure" on the activity's card in the Pending Activities
tab, opening the tab if it is not showing. The failure is shown as JSON;
the check compares its message.

**Fails when:** the activity is not pending, or its last failure says
something else.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: details-activity-last-failure
operations:
  - call:
      surface: web
      module: details
      verb: pendingActivity
    body:
      activity: $ACTIVITY
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.listed == true'
        check: the activity to be listed as pending
      - expr: '.data.lastFailure == $MESSAGE'
        check: the activity's last failure to show this message
```
