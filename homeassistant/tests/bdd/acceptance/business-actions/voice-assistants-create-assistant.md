---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates an assistant named \"{assistant}\" that speaks {language}"
---

# Business Action: Create an assistant that speaks a language

Settings > Voice assistants > Add assistant: the name and the language,
everything else as Home Assistant suggests, then Create. The driver appends a
short random tag to the name and hands the exact name on to later steps, so an
assistant an earlier run left behind is never mistaken for this one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-assistants-create-assistant
operations:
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
