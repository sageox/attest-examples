---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be told what is wrong with the configuration"
---

# Verification: Told what is wrong with the configuration

Tools > YAML says the configuration is invalid and names the file and line.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-yaml-told-what-is-wrong
operations:
  - call:
      surface: web
      module: tools
      verb: toldWhatIsWrong
    assert:
      - expr: '.data.invalid == true'
        check: Home Assistant says the configuration is invalid
      - expr: '.data.namesFile == true'
        check: the message names automations.yaml, the file with the typo
      - expr: '.data.namesLine == true'
        check: the message points at a line
```
