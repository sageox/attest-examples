---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets their language to \"{language}\""
---

# Business Action: Set their language

Profile > Localization > Language, picked by the name the picker shows.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profile-set-language
operations:
  - call:
      surface: web
      module: profile
      verb: setLanguage
    body:
      language: $LANGUAGE
    assert:
      - expr: '.data.set == true'
        check: Home Assistant switched to that language
```
