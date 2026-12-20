---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} shows times in \"{zone}\""
---

# Business Action: Show times in a time zone

Opens the time zone menu at the top of the page and picks a zone: "UTC"
and "Local" by name, any other by searching for a place ("Tokyo").

The search must leave exactly one zone. The browser keeps the choice.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: details-show-times-in
operations:
  - call:
      surface: web
      module: details
      verb: showTimesIn
    body:
      zone: $ZONE
    assert:
      - expr: '.data.chosen == true'
        check: the menu button to name the zone picked
```
