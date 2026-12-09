---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that Assist would turn on the \"{light}\""
---

# Verification: Assist would turn it on

The parse result matched the turn-on intent and named that light as its target.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-assist-would-turn-on
operations:
  - call:
      surface: web
      module: tools
      verb: assistResult
    body:
      entity: $LIGHT
    assert:
      - expr: '.data.matched == true'
        check: Assist understood the sentence
      - expr: '.data.intent == "HassTurnOn"'
        check: Assist would turn something on
      - expr: '.data.targetsEntity == true'
        check: Assist would act on that light
```
