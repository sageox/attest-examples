---
doc-audience: human
status: validated
aliases:
  verification:
    - "Assist should greet {persona} in German"
---

# Verification: Assist greets in German

The Assist dialog's first message, before anyone asks anything, is the German
greeting ("Wie kann ich behilflich sein?"), which it shows only when the
chosen assistant speaks German.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: assist-dialog-greets-in-german
operations:
  - call:
      surface: web
      module: assist-dialog
      verb: greetedInGerman
    assert:
      - expr: '.data.german == true'
        check: Assist greets them in German
```
