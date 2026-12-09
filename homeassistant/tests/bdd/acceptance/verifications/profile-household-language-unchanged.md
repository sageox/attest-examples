---
doc-audience: human
status: validated
aliases:
  verification:
    - "the language for the rest of the household should be unchanged"
---

# Verification: The household's language is unchanged

Home Assistant's own language setting (Settings > System > General), read over REST, is what it was before this person changed theirs.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: profile-household-language-unchanged
operations:
  - call:
      surface: web
      module: profile
      verb: householdLanguage
    assert:
      - expr: '.data.unchanged == true'
        check: the household's language did not change
```
