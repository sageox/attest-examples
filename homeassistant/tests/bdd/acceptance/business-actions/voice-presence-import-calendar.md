---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan creates a Local calendar named \"{name}\" by importing the file \"{file}\""
---

# Business Action: Create a Local calendar from an .ics file

Create a Local calendar from an .ics file. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-import-calendar
operations:
  - call:
      surface: web
      module: voice-presence
      verb: importCalendar
    body:
      name: $NAME
      file: $FILE
    assert:
      - expr: '.data.created == true'
        check: Home Assistant accepted the file and created the calendar
```
