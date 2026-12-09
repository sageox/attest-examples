---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has set up an AI-powered assistant named \"{assistant}\""
---

# Business Action: The household has an AI-powered assistant

The owner signs in, adds a conversation agent on the household's local AI (Ollama)
that may control the home, and an assistant that uses it for everything ("Prefer
handling commands locally" off). Only an administrator may add assistants.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: voice-assistants-has-an-ai-assistant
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
      verb: createAiAssistant
    body:
      name: $ASSISTANT
    assert:
      - expr: '.data.ollama == true'
        check: the local AI service is set up in Home Assistant
      - expr: '.data.agent == true'
        check: the AI conversation agent was added
      - expr: '.data.created == true'
        check: the new assistant appears in the list of assistants
    exports:
      ASSISTANT_CREATED: .data.name
```
