---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan lets Assist call the lamp \"{lamp}\" just \"{alias}\""
---

# Business Action: Give a lamp an alias for Assist

Give a lamp an alias for Assist. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-lamp-alias
operations:
  - call:
      surface: web
      module: voice-presence
      verb: lampAlias
    body:
      lamp: $LAMP
      alias: $ALIAS
    assert:
      - expr: '.data.aliased == true'
        check: the alias was typed in the lamp voice settings
```
