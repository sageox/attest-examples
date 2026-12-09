---
doc-audience: human
status: validated
aliases:
  verification:
    - "the country \"{country}\" and the language \"{language}\" should still be set after the restart"
---

# Verification: The country and language are kept

Opens Settings > System > General afresh: the country and language fields show the chosen ones by name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-general-region-kept
operations:
  - call:
      surface: web
      module: system-general
      verb: regionShown
    body:
      country: $COUNTRY
      language: $LANGUAGE
    assert:
      - expr: '.data.loaded == true'
        check: the General page drew its settings
      - expr: '.data.countryShown == true'
        check: the home keeps its new country
      - expr: '.data.languageShown == true'
        check: Home Assistant keeps its new language
```
