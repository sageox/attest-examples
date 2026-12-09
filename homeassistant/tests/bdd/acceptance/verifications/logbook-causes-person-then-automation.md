---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see {person} named as the cause of the first \"{device}\" entry and the automation \"{automation_name}\" as the cause of the second"
---

# Verification: Who and what caused each row

Reads the cause line of this run's two rows about the device, oldest first: "By <person>" and "By automation: <name>".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logbook-causes-person-then-automation
operations:
  - call:
      surface: web
      module: logbook
      verb: causes
    body:
      device: $DEVICE
      person: $PERSON
      automation: $AUTOMATION_NAME
    assert:
      - expr: '.data.firstByPerson == true'
        check: the first change names the person who made it
      - expr: '.data.secondByAutomation == true'
        check: the second change names the automation that made it
```
