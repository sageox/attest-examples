---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees the activity \"{activity}\" still pending after at least {count} attempts"
---

# Verification: An activity is still pending, retried at least so often

Opens the Pending Activities tab and reads the activity's card: listed at
all, and the attempt it is on ("9 / Unlimited"). The count comes from the
screen.

Temporal's own count, read just after, backs it. The page refreshes every
10 seconds, so it may trail Temporal but never lead it.

**Fails when:** the activity is not pending, shows fewer attempts, or shows
more attempts than Temporal has made.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: details-activity-attempts
operations:
  - call:
      surface: web
      module: details
      verb: pendingActivity
    body:
      activity: $ACTIVITY
      atLeast: $COUNT
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.listed == true'
        check: the activity to be listed as pending
      - expr: '.data.atLeast == true'
        check: the activity to show at least this many attempts
      - expr: '.data.agrees == true'
        check: the attempts shown to be ones Temporal has made
```
