---
doc-audience: human
status: validated
aliases:
  verification:
    - "the person \"{person_name}\" should still be tracked by the device tracker \"{tracker_name}\" after the restart"
---

# Verification: The person keeps their phone

After the restart, the person's details still list the phone as the device that belongs to them.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: people-still-tracked
operations:
  - call:
      surface: web
      module: people
      verb: stillTracked
    body:
      name: $PERSON_NAME
      tracker: $TRACKER_NAME
    assert:
      - expr: '.data.tracked == true'
        check: the person is still linked to their phone after a restart
```
