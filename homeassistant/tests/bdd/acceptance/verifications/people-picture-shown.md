---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the picture of the person \"{person_name}\" in the people list"
---

# Verification: The person's picture in People

Opens People: the person's badge shows their picture (served by Home Assistant) instead of their initials.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: people-picture-shown
operations:
  - call:
      surface: web
      module: people
      verb: pictureShown
    body:
      name: $PERSON_NAME
      how: open
    assert:
      - expr: '.data.shown == true'
        check: the person's badge shows the picture
```
