---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} dismisses the note about the new Overview"
---

# Business Action: Dismiss the note about the new Overview

Owners who used Home Assistant before 2026.2 see a "Welcome to the new overview dashboard" note until they dismiss it. Dismissing it once wiped every favorite (home-assistant/frontend#54822, fixed by PR #54825). The note is gone for good once dismissed, so a reused instance may not show it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: home-dismiss-the-welcome-note
operations:
  - call:
      surface: web
      module: overview
      verb: dismissWelcomeNote
    assert:
      - expr: '.data.goneAfter == true'
        check: the welcome note stays dismissed
```
