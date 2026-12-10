---
doc-audience: human
status: validated
aliases:
  verification:
    - "Assist's reply to {persona} should be in German"
---

# Verification: Assist's reply is in German

Assist's last answer is not an error and uses Home Assistant's German wording,
for example "... eingeschaltet" after turning something on.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: assist-dialog-reply-in-german
operations:
  - call:
      surface: web
      module: assist-dialog
      verb: inGerman
    assert:
      - expr: '.data.german == true'
        check: Assist answered in German
```
