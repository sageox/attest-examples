---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the language to \"{language}\""
---

# Business Action: Change Home Assistant's language

The language list in the regional settings, picked by the name it shows (e.g. "Français"), then Save. This is the language Home Assistant itself speaks: the names it gives entities, its notifications and voice. Each person's own screens follow the language in their profile.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: system-general-set-language
operations:
  - call:
      surface: web
      module: system-general
      verb: setLanguage
    body:
      language: $LANGUAGE
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the new language
```
