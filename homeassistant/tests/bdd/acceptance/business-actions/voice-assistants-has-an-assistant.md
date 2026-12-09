---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has set up an assistant named \"{assistant}\" that speaks {language}"
---

# Business Action: The household has an assistant that speaks a language

The owner signs in on the set-up Home Assistant and adds the assistant, as in
"creates an assistant named ... that speaks ...". Used when someone else in
the household (Casey) is the one who talks to it, since only an administrator
may add assistants.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: voice-assistants-has-an-assistant
operations:
  - call:
      surface: web
      module: home
      verb: use
    body:
      slot: ready
    assert:
      - expr: '.data.slot == "ready"'
        check: the scenario runs on the set-up instance
  - call:
      surface: web
      module: home
      verb: signIn
    body:
      as: owner
    assert:
      - expr: '.data.signedIn == true'
        check: the owner reached their dashboard after signing in
      - expr: '.data.isAdmin == true'
        check: the owner is an administrator, who may add assistants
  - call:
      surface: web
      module: voice-assistants
      verb: createAssistant
    body:
      name: $ASSISTANT
      language: $LANGUAGE
    assert:
      - expr: '.data.created == true'
        check: the new assistant appears in the list of assistants
    exports:
      ASSISTANT_CREATED: .data.name
```
