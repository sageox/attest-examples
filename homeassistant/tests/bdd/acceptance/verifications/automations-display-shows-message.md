---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the message on the \"{display}\" display"
---

# Verification: The display shows the message

The text display's own dialog shows exactly the message the script was run with.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-display-shows-message
operations:
  - call:
      surface: web
      module: automations
      verb: displayShows
    body:
      display: $DISPLAY
    assert:
      - expr: '.data.showsMessage == true'
        check: the script ran with the typed message and put it on the display
```
